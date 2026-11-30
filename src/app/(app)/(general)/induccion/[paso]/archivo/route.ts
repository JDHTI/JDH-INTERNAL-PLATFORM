import { NextResponse } from "next/server"

import { backendFetch } from "@/intranet/lib/api/backend-fetch"
import { relativeRedirect } from "@/intranet/lib/relative-redirect"
import { esIdDePaso, pasoHref } from "@/intranet/modules/induccion/induccion.config"

/**
 * Abre el documento de un paso. La API firma un enlace temporal al archivo
 * del repositorio del área si el paso está asignado a la persona y
 * desbloqueado, sin pedirle el permiso del módulo Documentos. El enlace vence
 * en minutos: se pide en cada clic y nunca se guarda en la página.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paso: string }> }
) {
  const { paso } = await params
  if (!esIdDePaso(paso)) {
    return new NextResponse(null, { status: 404 })
  }

  const fallo = () => relativeRedirect(`${pasoHref(paso)}?archivo=error`)
  try {
    const response = await backendFetch(`/training/steps/${paso}/download-url`)
    if (!response.ok) return fallo()
    const { url } = (await response.json()) as { url?: unknown }
    if (typeof url !== "string" || !/^https?:\/\//.test(url)) return fallo()
    return NextResponse.redirect(url)
  } catch {
    return fallo()
  }
}
