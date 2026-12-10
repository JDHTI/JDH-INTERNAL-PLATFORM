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
 * arma aquí, discreta (2026-12-10: la versión con la foto a todo el ancho y el
 * texto completo de la pieza mensual pesaba demasiado), en dos niveles:
 * 1. Foto redonda de 64px + «¡Felicitaciones!», el nombre y «Gracias por ser
 *    parte de esta gran familia.» (texto fijo, el mismo para todos).
 * 2. «Te felicitamos por tu N.º aniversario».
 * La foto se recorta desde arriba (`object-top`) para no cortar la cabeza, y
 * lleva `alt=""` porque el nombre ya está escrito al lado.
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
    // La misma caja que los cumpleaños de arriba (borde, `bg-card`, p-4):
    // un bloque más de la columna, no una pieza que compite con ellos. Sin
    // encabezado visible: «¡Felicitaciones!» ya dice de qué se trata; el `h2`
    // queda para lectores de pantalla.
    <section
      aria-labelledby="quinquenios-titulo"
      className="rounded-[var(--jdh-radius-md)] border border-border bg-card p-4"
    >
      <h2 id="quinquenios-titulo" className="sr-only">
        Quinquenios
      </h2>
      <Carousel
        data-lenis-prevent-horizontal
        tabIndex={0}
        aria-label="Quinquenios del mes"
        className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        opts={{ align: "start", loop: puedeCiclar }}
        plugins={plugins}
      >
        <CarouselContent>
          {quinquenios.map((quinquenio) => (
            <CarouselItem key={quinquenio.id} className="basis-full">
              {/* Nivel 1: foto chica + felicitación, nombre y agradecimiento. */}
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={quinquenio.foto}
                  alt=""
                  className="size-16 shrink-0 rounded-full object-cover object-top"
                />
                <div className="min-w-0">
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    ¡Felicitaciones!
                  </p>
                  <p className="truncate font-bold">{quinquenio.nombre}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    Gracias por ser parte de esta gran familia.
                  </p>
                </div>
              </div>
              {/* Nivel 2: el aniversario, en una línea. */}
              <p className="mt-3 border-t border-border pt-3 text-sm">
                Te felicitamos por tu{" "}
                <span className="font-bold tabular-nums">{quinquenio.anios}.º</span>{" "}
                aniversario
              </p>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
