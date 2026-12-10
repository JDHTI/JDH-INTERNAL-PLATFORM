"use client"

import * as React from "react"
import Autoplay from "embla-carousel-autoplay"
import { useReducedMotion } from "motion/react"

import { Carousel, CarouselContent, CarouselItem } from "@/intranet/components/ui/carousel"

import type { Quinquenio } from "../types"

/** Milisegundos entre avances automáticos — mismo ritmo que `NoticiasMiniSlider`. */
const AUTOPLAY_DELAY_MS = 5000

/**
 * Carrusel de quinquenios (5/10/15/20 años en la compañía), sin redirect ni
 * detalle. Vive en la columna derecha de la home, justo debajo de la casilla
 * de cumpleaños (ver `HomeView`).
 *
 * El CMS entrega la foto de la persona, su nombre y sus años; la tarjeta se
 * arma aquí. Bloque ink con los textos destacados en dorado
 * (`--color-gold-on-ink`, el de la pieza gráfica mensual): es el único bloque
 * oscuro de la columna, para darle movimiento a la página. Sin la foto a todo
 * el ancho de la primera versión, que pesaba demasiado:
 * 1. Foto redonda de 88px con borde dorado + «¡Felicitaciones!», el nombre y «¡Gracias por
 *    ser parte de esta gran familia!».
 * 2. El reconocimiento, en un párrafo corto.
 * 3. «Te felicitamos por tu N.º aniversario», con los años en grande.
 * Los textos son fijos, los mismos para todos. La foto se recorta desde
 * arriba (`object-top`) para no cortar la cabeza, y lleva `alt=""` porque el
 * nombre ya está escrito al lado.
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
    // Ink como los otros bloques oscuros de la home, con el borde de ink en
    // tema oscuro para que no se funda con el fondo. Sin encabezado visible:
    // «¡Felicitaciones!» ya dice de qué se trata; el `h2` queda para lectores
    // de pantalla.
    <section
      aria-labelledby="quinquenios-titulo"
      className="rounded-[var(--jdh-radius-md)] border border-transparent bg-primary p-5 text-primary-foreground dark:border-[var(--color-ink-border)]"
    >
      <h2 id="quinquenios-titulo" className="sr-only">
        Quinquenios
      </h2>
      <Carousel
        data-lenis-prevent-horizontal
        tabIndex={0}
        aria-label="Quinquenios del mes"
        // El anillo global (`--ring`) es neutral-900 en tema claro: sobre ink
        // no se vería.
        className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-on-ink)]"
        opts={{ align: "start", loop: puedeCiclar }}
        plugins={plugins}
      >
        <CarouselContent>
          {quinquenios.map((quinquenio) => (
            <CarouselItem key={quinquenio.id} className="basis-full">
              {/* Foto + felicitación, nombre y agradecimiento. */}
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={quinquenio.foto}
                  alt=""
                  // Borde y no `ring`: el anillo se pinta por fuera de la caja
                  // y el viewport del carrusel (`overflow-hidden`) lo cortaba.
                  className="size-22 shrink-0 rounded-full border-2 border-[var(--color-gold-on-ink)] object-cover object-top"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-gold-on-ink)]">
                    ¡Felicitaciones!
                  </p>
                  <p className="text-xl leading-tight font-bold text-balance">
                    {quinquenio.nombre}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--color-gold-on-ink)]">
                    ¡Gracias por ser parte de esta gran familia!
                  </p>
                </div>
              </div>
              {/* El reconocimiento. */}
              <p className="mt-4 text-sm text-[var(--color-on-ink-muted)]">
                Este reconocimiento es un símbolo de nuestro agradecimiento por
                tu entrega, pasión y por siempre dar lo mejor de ti.
              </p>
              {/* El aniversario, con los años en grande. */}
              <p className="mt-4 flex items-baseline gap-2 border-t border-[var(--color-ink-border)] pt-4 text-sm">
                Te felicitamos por tu
                <span className="text-3xl leading-none font-bold text-[var(--color-gold-on-ink)] tabular-nums">
                  {quinquenio.anios}.º
                </span>
                aniversario
              </p>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
