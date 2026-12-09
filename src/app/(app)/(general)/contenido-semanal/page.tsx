import { notFound } from "next/navigation"

import { Breadcrumbs } from "@/intranet/components/navigation/breadcrumbs"
import { ContenidoSemanal } from "@/intranet/modules/inicio"
import { getContenidoSemanal } from "@/intranet/modules/inicio/server/queries"

export const metadata = { title: "Contenido de la semana" }

/**
 * Texto completo del contenido semanal vigente (todas las secciones y la
 * imagen). La home solo muestra el título y la primera sección, con un
 * enlace aquí. 404 si no hay contenido vigente.
 */
export default async function Page() {
  const contenido = await getContenidoSemanal()
  if (!contenido) notFound()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumbs items={[{ label: "Intranet", href: "/" }, { label: contenido.title }]} />
      <ContenidoSemanal contenido={contenido} variante="completo" />
    </div>
  )
}
