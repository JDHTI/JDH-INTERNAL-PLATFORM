import { marcarTodasLeidas } from "@/intranet/modules/notificaciones/server/queries"
import { respuestaDeError } from "@/intranet/modules/notificaciones/server/route-error"

/** Marca como leídas todas las de la campana general. */
export async function PATCH() {
  try {
    await marcarTodasLeidas()
    return new Response(null, { status: 204 })
  } catch (error) {
    return respuestaDeError(error)
  }
}
