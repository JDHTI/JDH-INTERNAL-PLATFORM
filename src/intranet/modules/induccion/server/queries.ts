import "server-only"

import { backendFetch } from "@/intranet/lib/api/backend-fetch"

import type { MiFormacion, PasoDetalle } from "../types"
import {
  toMiFormacion,
  toPasoDetalle,
  type StepDetailDto,
  type TrainingMeDto,
} from "./training.mapper"

/**
 * La ruta de la persona (`GET /training/me`). `null` cuando la API no
 * responde o todavía no tiene el módulo (404 antes de desplegarlo): la página
 * muestra el aviso de no disponible en vez de caerse. La sesión ya la validó
 * el layout de la vista general (`requireUser`).
 */
export async function getMiFormacion(): Promise<MiFormacion | null> {
  try {
    const response = await backendFetch("/training/me")
    if (!response.ok) return null
    return toMiFormacion((await response.json()) as TrainingMeDto)
  } catch {
    return null
  }
}

export type LecturaPaso =
  | { estado: "ok"; paso: PasoDetalle }
  /** No es un paso de la persona, o su ruta no está publicada. */
  | { estado: "no-encontrado" }
  /** Es suyo, pero falta completar un paso anterior. */
  | { estado: "bloqueado" }
  | { estado: "error" }

export async function getPaso(pasoId: string): Promise<LecturaPaso> {
  try {
    const response = await backendFetch(`/training/steps/${pasoId}`)
    if (response.status === 404) return { estado: "no-encontrado" }
    if (response.status === 409) return { estado: "bloqueado" }
    if (!response.ok) return { estado: "error" }
    return {
      estado: "ok",
      paso: toPasoDetalle((await response.json()) as StepDetailDto),
    }
  } catch {
    return { estado: "error" }
  }
}
