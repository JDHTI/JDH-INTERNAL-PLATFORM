import Image from "next/image"

import type { FraseMotivacional } from "../types"
import { HomeGreeting } from "./home-greeting"
import { NotaMotivacional } from "./nota-motivacional"

/**
 * Apertura de la home: la foto corporativa del equipo en bodega
 * (`public/photos/equipo.webp`) a todo el ancho de la PANTALLA, con el saludo
 * y la frase motivacional flotando encima (2026-12-09). Antes el saludo y la
 * frase iban en una fila propia sobre la foto, y la foto cargaba un titular
 * fijo («Todo lo que pasa en JDH, en un solo lugar») que no cambiaba nunca;
 * ahora lo que se lee sobre la foto es lo que sí cambia: el saludo del momento
 * del día y la frase.
 *
 * Composición: el saludo abajo a la izquierda, en la columna de la página
 * (`max-w-[var(--container-wide)]` + `px-6`, igual que el header), y la
 * frase como tarjeta de papel abajo a la derecha. En mobile se apilan.
 *
 * Legibilidad: el texto del saludo va sobre un degradado ink que es casi
 * sólido en la esquina inferior izquierda (85–90%), donde vive el texto, y
 * se abre hacia arriba y a la derecha para dejar ver al equipo. La frase no
 * depende de la foto: es una tarjeta blanca con su propio fondo.
 *
 * Encuadre `50% 25%`: más centrado que el `50% 10%` de antes, para que el
 * equipo quede en el medio del banner y no pegado a su borde inferior, donde
 * ahora va el saludo. Más de ~30% corta las cabezas contra el menú.
 *
 * La técnica full-bleed (`relative left-1/2 w-screen -translate-x-1/2`) no
 * depende del padding/max-width del ancestro: `left-1/2` lleva el borde
 * izquierdo al centro real del viewport y `-translate-x-1/2` retrocede la
 * mitad del ancho propio (`100vw`). Requiere que no haya scroll horizontal
 * visible (`overflow-x: hidden` en `body`).
 *
 * Alto: desde `lg:` se deriva del viewport,
 * `clamp(340px, min(calc(100svh - 300px), 32vw), 600px)`: 461px en 1440×900
 * y el techo de 600px en 1920×1080. Ya incluye el saludo, que antes sumaba su
 * propia fila de ~140px encima de una foto de 518px. Por debajo de `lg:` es
 * un mínimo (`min-h`), no un alto fijo: el saludo y la tarjeta apilados
 * deciden cuánto crece, así nunca se cortan. Si cambia el alto del chrome, el
 * `300px` es el número a revisar, junto con el `pb-*` de `HomeView`.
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
    <section className="relative left-1/2 flex min-h-[380px] w-screen -translate-x-1/2 items-end overflow-hidden sm:min-h-[400px] lg:h-[clamp(340px,min(calc(100svh_-_300px),32vw),600px)]">
      <Image
        src="/photos/equipo.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_25%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-t from-[var(--color-ink)]/90 via-[var(--color-ink)]/45 to-[var(--color-ink)]/10"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-r from-[var(--color-ink)]/70 via-[var(--color-ink)]/20 to-transparent"
      />

      <div className="relative mx-auto flex w-full max-w-[var(--container-wide)] flex-col gap-6 px-6 pt-24 pb-8 lg:flex-row lg:items-end lg:justify-between lg:pb-10">
        <HomeGreeting nombreUsuario={nombreUsuario} nowIso={nowIso} />
        <NotaMotivacional frase={frase} />
      </div>
    </section>
  )
}
