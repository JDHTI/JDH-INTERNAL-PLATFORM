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
 * Carrusel de quinquenios (5/10/15/20 años en la compañía), sin redirect ni
 * detalle. Vive en la columna derecha de la home, justo debajo de la casilla
 * de cumpleaños (ver `HomeView`).
 *
 * El CMS entrega la foto de la persona, su nombre y sus años; la tarjeta se
 * arma aquí siguiendo la pieza gráfica mensual: foto cuadrada arriba y, debajo,
 * «¡Felicitaciones!», el nombre, el agradecimiento (texto fijo, el mismo para
 * todos) y un recuadro con los años en grande junto a «Aniversario». La foto
 * se recorta desde arriba (`object-top`) para no cortar la cabeza en retratos
 * verticales, y lleva `alt=""` porque el nombre ya está escrito debajo.
 *
 * En blanco y gris sobre ink, como el resto de bloques ink de la home: el
 * dorado de la pieza impresa no existe como token de la intranet.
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
    // Sin encabezado visible y con padding mínimo (p-2): «¡Felicitaciones!» y
    // el recuadro de los años ya dicen de qué se trata, así que la foto ocupa
    // casi todo el ancho. El `h2` queda solo para lectores de pantalla.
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
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={quinquenio.foto}
                  alt=""
                  className="aspect-square w-full rounded-[var(--jdh-radius-sm)] object-cover object-top"
                />
                <figcaption className="px-3 pt-4 pb-3">
                  <p className="text-sm font-medium text-[var(--color-on-ink-muted)]">
                    ¡Felicitaciones!
                  </p>
                  <p className="mt-1 text-2xl leading-tight font-bold text-balance">
                    {quinquenio.nombre}
                  </p>
                  <p className="mt-3 font-bold">
                    ¡Gracias por ser parte de esta gran familia!
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-on-ink-muted)]">
                    Este reconocimiento es un símbolo de nuestro agradecimiento
                    por tu entrega, pasión y por siempre dar lo mejor de ti.
                  </p>
                  <div className="mt-4 flex items-center gap-4 rounded-[var(--jdh-radius-md)] border border-[var(--color-ink-border)] px-4 py-3">
                    <p className="text-6xl leading-none font-bold tabular-nums">
                      {quinquenio.anios}
                      <span className="sr-only">
                        {quinquenio.anios === 1 ? " año." : " años."}
                      </span>
                    </p>
                    <p className="flex flex-col">
                      <span className="text-sm text-[var(--color-on-ink-muted)]">
                        Te felicitamos en tu
                      </span>
                      <span className="text-xl leading-tight font-bold">Aniversario</span>
                      <span className="text-sm text-[var(--color-on-ink-muted)]">
                        Esperamos que sean muchos más
                      </span>
                    </p>
                  </div>
                </figcaption>
              </figure>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
