import { notFound } from "next/navigation"

import {
  esIdDePaso,
  PasoBloqueadoView,
  PasoErrorView,
  PasoView,
} from "@/intranet/modules/induccion"
import { getPaso } from "@/intranet/modules/induccion/server/queries"

export const metadata = { title: "Mi ruta de formación" }

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ paso: string }>
  searchParams: Promise<{ archivo?: string }>
}) {
  const [{ paso: pasoId }, { archivo }] = await Promise.all([params, searchParams])
  if (!esIdDePaso(pasoId)) notFound()

  const lectura = await getPaso(pasoId)
  if (lectura.estado === "no-encontrado") notFound()
  if (lectura.estado === "bloqueado") return <PasoBloqueadoView />
  if (lectura.estado === "error") return <PasoErrorView />

  return <PasoView paso={lectura.paso} errorArchivo={archivo === "error"} />
}
