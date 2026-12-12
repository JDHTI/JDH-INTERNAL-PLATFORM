import "server-only"

import { backendFetch } from "@/intranet/lib/api/backend-fetch"

import { PAGE_SIZE } from "../notificaciones.config"
import type { FeedNotificaciones } from "../types"
import { mapNotificacion, type RawFeedNotificaciones } from "./notificacion.mapper"

/**
 * SEAM API: acceso server-only a `/notifications` de internal-platform-api, sobre
 * `backendFetch` (reenvía las cookies de sesión). Esta es la campana general:
 * `ambito=general` trae solo NOTICIA, EVENTO y CERTIFICADO; los avisos de los
 * módulos van a la campana del workspace.
 */
const AMBITO = "general"

/**
 * Una respuesta del API que no es 2xx. Antes cada función la convertía en un
 * feed vacío, y así una ruta que daba 404 pasó meses sin que nadie lo notara:
 * ahora se registra y llega al route handler, que responde con un error.
 */
export class NotificacionesApiError extends Error {
  constructor(
    readonly status: number,
    readonly request: string
  ) {
    super(`${request} -> ${status}`)
    this.name = "NotificacionesApiError"
  }
}

async function llamar(path: `/${string}`, init: RequestInit = {}): Promise<Response> {
  const request = `${init.method ?? "GET"} ${path}`
  const response = await backendFetch(path, init)
  if (!response.ok) {
    console.error(`[notificaciones] la API respondió ${response.status} a ${request}`)
    throw new NotificacionesApiError(response.status, request)
  }
  return response
}

export async function getNotificaciones(page: number = 1): Promise<FeedNotificaciones> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), ambito: AMBITO })
  const response = await llamar(`/notifications?${params.toString()}`)
  const data = (await response.json()) as RawFeedNotificaciones
  return {
    items: data.items.map(mapNotificacion),
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
    noLeidas: data.no_leidas,
  }
}

export async function marcarNotificacionLeida(id: string): Promise<void> {
  await llamar(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" })
}

export async function marcarTodasLeidas(): Promise<void> {
  await llamar(`/notifications/read?ambito=${AMBITO}`, { method: "PATCH" })
}

export async function getPushClavePublica(): Promise<string | null> {
  const response = await llamar("/notifications/push/public-key")
  const data = (await response.json()) as { clave: string | null }
  return data.clave
}

export interface PushSuscripcionInput {
  endpoint: string
  p256dh: string
  auth: string
  expirationTime?: string
}

export async function registrarPushSuscripcion(dto: PushSuscripcionInput): Promise<void> {
  await llamar("/notifications/push/subscriptions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(dto),
  })
}

export async function darDeBajaPushSuscripcion(endpoint: string): Promise<void> {
  const params = new URLSearchParams({ endpoint })
  await llamar(`/notifications/push/subscriptions?${params.toString()}`, { method: "DELETE" })
}
