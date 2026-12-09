import Image from "next/image"

import type { FraseMotivacional } from "../types"
import { HomeDate } from "./home-date"
import { HomeGreeting } from "./home-greeting"

/**
 * Apertura de la home: la foto de tres personas del equipo en la oficina
 * (`public/photos/hero-oficina.jpg`, 2560×1440, desde 2026-12-09; antes la
 * del equipo en bodega, `equipo.webp`) a todo el ancho de la PANTALLA, con dos
 * textos flotando en su pie (2026-12-09):
 *
 * - A la izquierda, el saludo (el `h1` de la página) con la frase
 *   motivacional justo debajo, como un solo mensaje (`HomeGreeting`).
 * - A la derecha, la fecha (`HomeDate`), aparte: es un dato, no parte del
 *   mensaje.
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
 * horizontal refuerza el lado izquierdo, el del saludo, que en esta foto es
 * vidrio y pared blanca: por eso el horizontal arranca en 80%, no en 60%.
 *
 * Encuadre `50% 4%`: las cabezas están entre el 6% y el 12% del alto de la
 * foto. Con el hero bajo (~250px en un portátil) el recorte vertical tiene
 * que quedar bien por debajo de eso o las pega al menú; con 4% la cabeza más
 * alta queda a ~30px del borde en 1530×786 y a ~50px en 1920×1080. No subir
 * de ~6%.
 *
 * La técnica full-bleed (`relative left-1/2 w-screen -translate-x-1/2`) no
 * depende del padding/max-width del ancestro: `left-1/2` lleva el borde
 * izquierdo al centro real del viewport y `-translate-x-1/2` retrocede la
 * mitad del ancho propio (`100vw`). Requiere que no haya scroll horizontal
 * visible (`overflow-x: hidden` en `body`).
 *
 * Alto: lo que sobra de la primera pantalla después del chrome, el rótulo
 * «Todo lo que pasa en JDH» y las tres casillas de `HomeSlider`, así la
 * primera pantalla termina justo bajo las casillas: se ven enteras y no asoma
 * la imagen del bloque siguiente (contenido semanal), que cortada se leía
 * como un error. `100svh − 258px − --home-card-h`, donde 258px es el chrome
 * (118: header 69 + menú 49), el aire bajo el hero (32), el titular con su
 * bajada (60), el mismo aire entre titular y casillas (32) y un margen al
 * pie (16).
 * Mínimo 240px. Es
 * un `min-height`: si el saludo y la frase apilados (mobile) necesitan más,
 * el hero crece y nunca los corta. Con la barra de avisos visible o un
 * comunicado destacado, la cuenta se corre esos píxeles.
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
    <section className="relative left-1/2 flex min-h-[max(240px,calc(100svh_-_258px_-_var(--home-card-h)))] w-screen -translate-x-1/2 items-end overflow-hidden">
      <Image
        src="/photos/hero-oficina.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_4%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-b from-[var(--color-ink)]/20 via-[var(--color-ink)]/35 to-[var(--color-ink)]/90"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-r from-[var(--color-ink)]/80 via-[var(--color-ink)]/25 to-transparent"
      />

      <div className="relative mx-auto flex w-full max-w-[var(--container-wide)] flex-col gap-4 px-6 pt-20 pb-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:pb-8">
        <HomeGreeting nombreUsuario={nombreUsuario} nowIso={nowIso} frase={frase} />
        <div className="shrink-0 lg:text-right">
          <HomeDate nowIso={nowIso} />
        </div>
      </div>
    </section>
  )
}
