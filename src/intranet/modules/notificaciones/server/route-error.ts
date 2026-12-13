import "server-only"

import { NextResponse } from "next/server"

import { NotificacionesApiError } from "./queries"

/**
 * Lo que responden los route handlers de `/api/notificaciones` cuando el API
 * falla: la sesión vencida pasa como 401; lo demás (una ruta que no existe, un
 * 5xx, el API caído) como 502, para que la campana muestre el error en vez de
 * una lista vacía.
 */
export function respuestaDeError(error: unknown): NextResponse {
  if (error instanceof NotificacionesApiError && error.status === 401) {
    return NextResponse.json({ detail: "Tu sesión venció. Vuelve a iniciar sesión." }, { status: 401 })
  }
  if (!(error instanceof NotificacionesApiError)) {
    console.error("[notificaciones] no hubo respuesta de la API:", error)
  }
  return NextResponse.json(
    { detail: "No se pudieron consultar las notificaciones. Intenta de nuevo en unos minutos." },
    { status: 502 }
  )
}
