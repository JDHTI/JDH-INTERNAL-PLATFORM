"use client"

import * as React from "react"
import Autoplay from "embla-carousel-autoplay"
import { useReducedMotion } from "motion/react"

import { Carousel, CarouselContent, CarouselItem } from "@/intranet/components/ui/carousel"
import { cn } from "@/intranet/lib/utils"

import type { Quinquenio } from "../types"

/** Milisegundos entre avances automáticos — mismo ritmo que `NoticiasMiniSlider`. */
const AUTOPLAY_DELAY_MS = 5000

/**
 * Carrusel de las tarjetas conmemorativas de quinquenios (5/10/15/20 años en
 * la compañía), sin redirect ni detalle. Vive en la columna derecha de la
 * home, justo debajo de la casilla de cumpleaños (ver `HomeView`).
 *
 * Cada tarjeta es una pieza gráfica con el nombre, la foto y los años ya
 * impresos, en 8:7 (las páginas del PDF mensual, 454×397 pt). Por eso
 * se muestra completa (`object-contain` en un marco 8:7), sin pie de foto ni
 * encabezado visible y casi a todo el ancho de la caja: recortarla cortaba el
 * texto, y un pie repetía el nombre. `title` va como texto alternativo, que
 * es lo único que lee un lector de pantalla.
 *
 * Mismo patrón de autoplay + `prefers-reduced-motion` que
 * `NoticiasMiniSlider`: sin controles de flecha (no hay nada más que "ver la
 * siguiente foto"), un slide a la vez porque la columna es angosta (`1fr`).
 *
 * `<img>` plano (no `next/image`): `next.config.ts` no declara
 * `images.remotePatterns`, mismo criterio que `ContenidoSemanal`/`OverlayCard`
 * para imágenes que vienen del CMS.
 *
 * Devuelve `null` si no hay entradas (CMS sin sembrar o caído — `queries.ts`
 * ya degrada a `[]`), igual que el resto de bloques de la home.
 */
export function QuinqueniosCarousel({
  quinquenios,
}: {
  quinquenios: Quinquenio[]
}) {
  const reduce = useReducedMotion()
  const puedeCiclar = quinquenios.length > 1

  const plugins = React.useMemo(
    () =>
      puedeCiclar && !reduce
        ? [
            Autoplay({
              delay: AUTOPLAY_DELAY_MS,
              stopOnMouseEnter: true,
              stopOnInteraction: false,
            }),
          ]
        : [],
    [puedeCiclar, reduce]
  )

  if (quinquenios.length === 0) return null

  return (
    // Sin encabezado visible y con padding mínimo (p-2): la tarjeta ya dice
    // de qué se trata («¡Felicitaciones!», los años), así que la imagen ocupa
    // casi toda la caja. El `h2` queda solo para lectores de pantalla.
    <section
      aria-labelledby="quinquenios-titulo"
      className={cn(
        "border p-2",
        "border-transparent bg-primary text-primary-foreground dark:border-[var(--color-ink-border)]"
      )}
    >
      <h2 id="quinquenios-titulo" className="sr-only">
        Quinquenios
      </h2>
      <Carousel
        data-lenis-prevent-horizontal
        tabIndex={0}
        aria-label="Quinquenios del mes"
        // El anillo global (`--ring`) es neutral-900 en tema claro: sobre el
        // fondo ink de este bloque no se vería.
        className="focus-visible:outline-[var(--color-focus-on-ink)]"
        opts={{ align: "start", loop: puedeCiclar }}
        plugins={plugins}
      >
        <CarouselContent>
          {quinquenios.map((quinquenio) => (
            <CarouselItem key={quinquenio.id} className="basis-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={quinquenio.image}
                alt={quinquenio.title}
                className="aspect-[8/7] w-full rounded-[var(--jdh-radius-sm)] object-contain"
              />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
