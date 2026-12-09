import { FadeIn } from "@/intranet/components/motion/fade-in"

import { primerNombre, saludoPara } from "../inicio.config"
import type { FraseMotivacional } from "../types"
import { NotaMotivacional } from "./nota-motivacional"

/**
 * Saludo de apertura de la home, sobre la foto del hero (`HomeHero`), en
 * blanco sobre el degradado ink: el saludo y, justo debajo, la frase
 * motivacional, que se lee como su continuación («Buenos días, Ana» / «Cada
 * gran logro…»). La fecha va aparte, al otro lado del hero (`HomeDate`):
 * es un dato, no parte del mensaje.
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
    <FadeIn className="min-w-0 flex-1 space-y-2 text-[var(--color-on-ink)]">
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {nombre ? `${saludo}, ${nombre}` : saludo}
      </h1>
      <NotaMotivacional frase={frase} />
    </FadeIn>
  )
}
