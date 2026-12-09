import Image from "next/image"

import type { FraseMotivacional } from "../types"
import { HomeGreeting } from "./home-greeting"
import { NotaMotivacional } from "./nota-motivacional"

/**
 * Apertura de la home: la foto corporativa del equipo en bodega
 * (`public/photos/equipo.webp`) a todo el ancho de la PANTALLA, con dos
 * textos flotando en su pie (2026-12-09):
 *
 * - A la izquierda, el saludo y la fecha (`HomeGreeting`), el `h1` de la
 *   página.
 * - A la derecha, la frase motivacional entre comillas (`NotaMotivacional`),
 *   como texto, sin tarjeta ni ícono.
 *
 * El titular de la intranet («Todo lo que pasa en JDH, en un solo lugar») ya
 * no va sobre la foto: abre la sección del video, las noticias y los
 * cumpleaños (`HomeView`).
 *
 * Los textos van en la columna de la página (`max-w-[var(--container-wide)]`
 * + `px-6`, igual que el header), así el saludo cae bajo el logo. En mobile se
 * apilan.
 *
 * Legibilidad: dos degradados ink. El vertical deja la parte de arriba casi
 * limpia (las caras) y llega al 90% en el pie, donde está el texto; el
 * horizontal refuerza el lado izquierdo, el del saludo.
 *
 * Encuadre `50% 12%`: la cabeza más alta del grupo (el hombre del centro)
 * está a ~14% del alto de la foto, así que el recorte vertical tiene que
 * quedar por debajo de eso o la corta contra el menú. Con 12% le quedan
 * ~65px de aire en 1440 y ~85px en 1920. No subir de ~15%.
 *
 * La técnica full-bleed (`relative left-1/2 w-screen -translate-x-1/2`) no
 * depende del padding/max-width del ancestro: `left-1/2` lleva el borde
 * izquierdo al centro real del viewport y `-translate-x-1/2` retrocede la
 * mitad del ancho propio (`100vw`). Requiere que no haya scroll horizontal
 * visible (`overflow-x: hidden` en `body`).
 *
 * Alto: desde `lg:` se deriva del viewport,
 * `clamp(300px, min(calc(100svh - 340px), 26vw), 480px)`: 374px en 1440×900
 * y el techo de 480px en 1920×1080. Por debajo de `lg:` es un mínimo
 * (`min-h`), no un alto fijo: el saludo y la frase apilados deciden cuánto
 * crece, así nunca se cortan. Si cambia el alto del chrome, el `340px` es el
 * número a revisar, junto con el `pb-*` de `HomeView`.
 *
 * `next/image` con `priority`: es el LCP de la página.
 */
export function HomeHero({
  nombreUsuario,
  nowIso,
  frase,
}: {
  nombreUsuario: string
  nowIso: string
  frase: FraseMotivacional | null
}) {
  return (
    <section className="relative left-1/2 flex min-h-[320px] w-screen -translate-x-1/2 items-end overflow-hidden sm:min-h-[340px] lg:h-[clamp(300px,min(calc(100svh_-_340px),26vw),480px)]">
      <Image
        src="/photos/equipo.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_12%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-b from-[var(--color-ink)]/20 via-[var(--color-ink)]/35 to-[var(--color-ink)]/90"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-r from-[var(--color-ink)]/60 via-[var(--color-ink)]/15 to-transparent"
      />

      <div className="relative mx-auto flex w-full max-w-[var(--container-wide)] flex-col gap-6 px-6 pt-24 pb-8 lg:flex-row lg:items-end lg:justify-between lg:pb-10">
        <HomeGreeting nombreUsuario={nombreUsuario} nowIso={nowIso} />
        <NotaMotivacional frase={frase} />
      </div>
    </section>
  )
}
