import type { NextRequest } from "next/server"

import { marcarNotificacionLeida } from "@/intranet/modules/notificaciones/server/queries"
import { respuestaDeError } from "@/intranet/modules/notificaciones/server/route-error"

export async function PATCH(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    await marcarNotificacionLeida(id)
    return new Response(null, { status: 204 })
  } catch (error) {
    return respuestaDeError(error)
  }
}
