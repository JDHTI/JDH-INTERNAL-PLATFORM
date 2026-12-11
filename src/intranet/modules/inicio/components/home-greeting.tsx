import { FadeIn } from "@/intranet/components/motion/fade-in"

import { primerNombre, saludoPara } from "../inicio.config"
import type { FraseMotivacional } from "../types"
import { HomeDate } from "./home-date"
import { NotaMotivacional } from "./nota-motivacional"

/**
 * Bloque de texto del hero (`HomeHero`): la fecha arriba, como un dato chico;
 * el saludo, el `h1` de la página; y justo debajo la frase motivacional, que
 * se lee como su continuación («Buenos días, Ana» / «Cada gran logro…»).
 *
 * El color lo pone el hero (`currentColor`): blanco, sobre el borde oscuro
 * de los banners desde `lg:` y sobre ink en mobile. La fecha y la frase van
 * en ese mismo color con menos opacidad.
 *
 * 448px de ancho como máximo (`max-w-md`): el velo del hero 2 cubre hasta
 * ahí (`HomeHero`), y más allá la foto se aclara.
 *
 * Grande y alineado a la izquierda de la columna de la página (no un
 * `SectionHeader`, que solo llega a `text-3xl sm:text-4xl` incluso en
 * `size="hero"`, y ese tamaño además fuerza el centrado).
 *
 * `FadeIn` reemplaza la animación de entrada que daba `SectionHeader` (vía
 * `Stagger`/`StaggerItem`) para no perderla al dejar de usarlo.
 */
export function HomeGreeting({
  nombreUsuario,
  nowIso,
  frase,
}: {
  nombreUsuario: string
  nowIso: string
  frase: FraseMotivacional | null
}) {
  const nombre = primerNombre(nombreUsuario)
  const saludo = saludoPara(new Date(nowIso))

  return (
    <FadeIn className="min-w-0 max-w-md space-y-2">
      <HomeDate nowIso={nowIso} />
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {nombre ? `${saludo}, ${nombre}` : saludo}
      </h1>
      <NotaMotivacional frase={frase} />
    </FadeIn>
  )
}
