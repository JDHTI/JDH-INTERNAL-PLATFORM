import { NextResponse, type NextRequest } from "next/server"

import { getNotificaciones } from "@/intranet/modules/notificaciones/server/queries"
import { respuestaDeError } from "@/intranet/modules/notificaciones/server/route-error"

/** Feed de la campana general (`ambito=general`), con el conteo de no leídas. */
export async function GET(request: NextRequest) {
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1)
  try {
    return NextResponse.json(await getNotificaciones(page))
  } catch (error) {
    return respuestaDeError(error)
  }
}
