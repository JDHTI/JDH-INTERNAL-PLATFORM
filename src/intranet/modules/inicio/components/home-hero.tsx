import Image from "next/image"

import type { FraseMotivacional } from "../types"
import { HomeGreeting } from "./home-greeting"

/**
 * Apertura de la home: el banner de diseño (`public/photos/hero-home.jpg`,
 * 1920×510, ~3,76:1) a todo el ancho de la PANTALLA, con un solo bloque de
 * texto a la izquierda (`HomeGreeting`): la fecha, el saludo (el `h1` de la
 * página) y la frase motivacional debajo.
 *
 * El banner viene compuesto para esto: la persona a la derecha y la pared
 * clara a la izquierda, libre para el texto. Por eso desde `lg:` el texto va
 * en ink sobre la pared, sin sombras ni degradados (ink sobre el color de
 * relleno de la pared, 8.9:1), y la foto se ve tal cual. Es la misma en los dos
 * temas, así que el texto también.
 *
 * Mobile parte de la misma imagen: va arriba, a todo el ancho y en su
 * proporción, completa y sin recorte (390px → ~104px de alto); el texto va
 * debajo, en blanco sobre el fondo ink. Ahí el alto del hero es el de la
 * imagen más el texto.
 *
 * El titular de la intranet («Todo lo que pasa en JDH, en un solo lugar») no
 * va sobre la foto: abre la sección del video, las noticias y los cumpleaños
 * (`HomeView`).
 *
 * La técnica full-bleed (`relative left-1/2 w-screen -translate-x-1/2`) no
 * depende del padding/max-width del ancestro: `left-1/2` lleva el borde
 * izquierdo al centro real del viewport y `-translate-x-1/2` retrocede la
 * mitad del ancho propio (`100vw`). Requiere que no haya scroll horizontal
 * visible (`overflow-x: hidden` en `body`).
 *
 * Alto desde `lg:`: se calculó para que la primera pantalla terminara bajo
 * la fila de tres casillas (video / noticia / cumpleaños). Esa fila se quitó
 * el 2026-12-10 y el alto quedó igual, a propósito: debajo asoman el titular
 * y el comienzo de la noticia destacada. `100svh − 258px − --home-card-h`, donde
 * 258px es el chrome (118: header 69 + menú 49), el aire bajo el hero (32),
 * el titular con su bajada (60), el aire entre titular y casillas (32) y un
 * margen al pie (16). Mínimo 240px. Con la barra de avisos visible o un
 * comunicado destacado, la cuenta se corre esos píxeles.
 *
 * Sin zoom: el banner no se estira para llenar el ancho (en un portátil la
 * caja ronda 6:1 contra los 3,76:1 de la imagen, y `object-cover` a todo el
 * ancho la ampliaba hasta cortar la cabeza). Se muestra entero, a la altura
 * del hero y contra el borde derecho; a la izquierda sigue el color de su
 * borde (`--color-home-hero-fill`). En pantallas más altas que 3,76:1 el
 * banner sale más ancho que la ventana y pierde un poco de pared por la
 * izquierda.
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
    <section className="relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-[var(--color-ink)] lg:flex lg:min-h-[max(240px,calc(100svh_-_258px_-_var(--home-card-h)))] lg:items-center lg:bg-[var(--color-home-hero-fill)]">
      {/* El banner en su proporción (1920:510), sin zoom ni recorte: desde
          `lg:` mide el alto del hero y va contra el borde derecho; el ancho
          que sobra a la izquierda lo llena `--color-home-hero-fill`, el color
          del borde del banner. En mobile, a todo el ancho. */}
      <div className="relative aspect-[1920/510] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:w-auto">
        <Image
          src="/photos/hero-home.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 70vw, 100vw"
          className="object-cover"
        />
      </div>

      <div className="relative mx-auto w-full max-w-[var(--container-wide)] px-6 py-5 text-[var(--color-on-ink)] lg:py-8 lg:text-[var(--color-ink)]">
        <HomeGreeting nombreUsuario={nombreUsuario} nowIso={nowIso} frase={frase} />
      </div>
    </section>
  )
}
