import type { EstadoPaso, SigModuloSlug, TipoPaso } from "./types"

export const INDUCCION_PATH = "/induccion"

export function pasoHref(pasoId: string): `/${string}` {
  return `${INDUCCION_PATH}/${pasoId}`
}

/** Route handler que pide el enlace firmado del archivo y redirige a él. */
export function pasoArchivoHref(pasoId: string): `/${string}` {
  return `${INDUCCION_PATH}/${pasoId}/archivo`
}

/** Los pasos del SIG abren su módulo en `/sig/[modulo]`. */
export function sigModuloHref(modulo: SigModuloSlug): `/${string}` {
  return `/sig/${modulo}`
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Los ids de paso son UUID: cualquier otra cosa es un 404 sin llamar a la API. */
export function esIdDePaso(value: string): boolean {
  return UUID.test(value)
}

/** Texto de cada estado. El estado nunca se comunica solo con color o icono. */
export const ESTADO_LABEL: Record<EstadoPaso, string> = {
  bloqueado: "Bloqueado",
  disponible: "Pendiente",
  asistencia: "Falta la evaluación",
  completado: "Completado",
}

export const TIPO_LABEL: Record<TipoPaso, string> = {
  documento: "Documento",
  enlace: "Enlace",
  sig: "Módulo del SIG",
}

// Zona horaria fija: el servidor corre en UTC y la fecha debe ser la de
// Colombia, igual en el render del servidor y en cualquier navegador.
const FECHA_HORA = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Bogota",
})

/** "2026-11-30T15:04:00Z" → "30 de noviembre de 2026, 10:04 a. m." */
export function formatFechaHora(iso: string): string {
  return FECHA_HORA.format(new Date(iso))
}

export function formatTamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString("es-CO", {
    maximumFractionDigits: 1,
  })} MB`
}
