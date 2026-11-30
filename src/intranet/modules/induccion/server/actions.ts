"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { PERMISSIONS } from "@/intranet/config/permissions"
import { backendFetch } from "@/intranet/lib/api/backend-fetch"
import { requirePermissions } from "@/intranet/lib/auth"

import { esIdDePaso, INDUCCION_PATH } from "../induccion.config"
import type { Intento } from "../types"
import { toIntento, type AttemptDto } from "./training.mapper"

type Resultado<T> = { ok: true; data: T } | { ok: false; mensaje: string }

const MENSAJE_BLOQUEADO =
  "Este paso todavía no está disponible. Completa primero los anteriores."
const MENSAJE_ERROR = "No se pudo guardar. Intenta de nuevo."

const respuestasSchema = z.array(z.number().int().min(0)).min(1).max(100)

/**
 * Registra la asistencia al paso (`POST /training/steps/{id}/attendance`).
 * La API la guarda una sola vez, con la fecha de la primera confirmación.
 */
export async function confirmarAsistencia(
  pasoId: string
): Promise<Resultado<null>> {
  await requirePermissions([PERMISSIONS.induccion.read])
  if (!esIdDePaso(pasoId)) return { ok: false, mensaje: MENSAJE_ERROR }

  const response = await backendFetch(`/training/steps/${pasoId}/attendance`, {
    method: "POST",
  })
  if (response.status === 409) return { ok: false, mensaje: MENSAJE_BLOQUEADO }
  if (!response.ok) return { ok: false, mensaje: MENSAJE_ERROR }

  revalidatePath(INDUCCION_PATH, "layout")
  return { ok: true, data: null }
}

/**
 * Envía un intento de la evaluación (`POST /training/steps/{id}/attempts`):
 * una opción por pregunta, en el orden de las preguntas. La API califica y
 * guarda el intento; la respuesta correcta nunca llega al navegador.
 */
export async function enviarIntento(
  pasoId: string,
  respuestas: number[]
): Promise<Resultado<Intento>> {
  await requirePermissions([PERMISSIONS.induccion.read])
  const parsed = respuestasSchema.safeParse(respuestas)
  if (!esIdDePaso(pasoId) || !parsed.success) {
    return { ok: false, mensaje: "Responde todas las preguntas." }
  }

  const response = await backendFetch(`/training/steps/${pasoId}/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers: parsed.data }),
  })
  if (response.status === 409) {
    return {
      ok: false,
      mensaje: "Confirma la lectura antes de presentar la evaluación.",
    }
  }
  if (response.status === 422) {
    return { ok: false, mensaje: "Responde todas las preguntas." }
  }
  if (!response.ok) return { ok: false, mensaje: MENSAJE_ERROR }

  const intento = toIntento((await response.json()) as AttemptDto)
  revalidatePath(INDUCCION_PATH, "layout")
  return { ok: true, data: intento }
}
