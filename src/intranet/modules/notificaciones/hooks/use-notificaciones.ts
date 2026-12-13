"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { NOTIFICACIONES_ENDPOINT, POLL_INTERVAL_MS } from "../notificaciones.config"
import type { FeedNotificaciones } from "../types"

export const notificacionesKeys = {
  all: ["notificaciones"] as const,
  feed: (page: number) => [...notificacionesKeys.all, "feed", page] as const,
}

/** El `detail` que pone el route handler; si no viene, una frase genérica. */
async function errorDe(res: Response, porDefecto: string): Promise<Error> {
  const body = (await res.json().catch(() => null)) as { detail?: unknown } | null
  return new Error(typeof body?.detail === "string" ? body.detail : porDefecto)
}

/**
 * Feed + conteo de no leídas en una sola llamada: la API ya los junta en la
 * misma respuesta, así que el badge no necesita un segundo endpoint. Respaldado
 * por el route handler `/api/notificaciones`, que usa el seam `getNotificaciones`.
 */
export function useNotificaciones(page: number = 1) {
  return useQuery<FeedNotificaciones>({
    queryKey: notificacionesKeys.feed(page),
    queryFn: async () => {
      const res = await fetch(`${NOTIFICACIONES_ENDPOINT}?page=${page}`)
      if (!res.ok) throw await errorDe(res, "No se pudieron cargar las notificaciones.")
      return res.json()
    },
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: true,
  })
}

export function useMarcarLeida() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${NOTIFICACIONES_ENDPOINT}/${id}/leida`, { method: "PATCH" })
      if (!res.ok) throw await errorDe(res, "No se pudo marcar como leída.")
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificacionesKeys.all })
    },
    onError: (error) => toast.error(error.message),
  })
}

export function useMarcarTodasLeidas() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`${NOTIFICACIONES_ENDPOINT}/leidas`, { method: "PATCH" })
      if (!res.ok) throw await errorDe(res, "No se pudieron marcar todas como leídas.")
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificacionesKeys.all })
    },
    onError: (error) => toast.error(error.message),
  })
}
