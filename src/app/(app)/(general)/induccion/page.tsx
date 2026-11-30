import { InduccionView } from "@/intranet/modules/induccion"
import { getMiFormacion } from "@/intranet/modules/induccion/server/queries"

export const metadata = { title: "Mi ruta de formación" }

export default async function Page() {
  const formacion = await getMiFormacion()
  return <InduccionView formacion={formacion} />
}
