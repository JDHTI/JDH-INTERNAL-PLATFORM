"use client"

import * as React from "react"
import Image from "next/image"

import { cn } from "@/intranet/lib/utils"

import { HOME_HERO_BANNERS, HOME_HERO_INTERVALO_MS } from "../inicio.config"

/**
 * Velo ink detrás de la columna del texto, para el banner que lo pide
 * (`velo`): ink al 70% hasta donde termina el texto (24px de padding + los
 * 448px del saludo, contados desde el borde de la columna de la página) y
 * transparente 160px después. Sobre la zona más clara del hero 2 (#afaba8)
 * el blanco queda en ~9:1 y la frase, al 85%, por encima de 6:1. Donde la
 * foto ya es oscura casi no cambia nada.
 */
const VELO_TEXTO =
  "linear-gradient(90deg, color-mix(in srgb, var(--color-ink) 70%, transparent) calc(max(0px, (100% - var(--container-wide)) / 2) + 472px), transparent calc(max(0px, (100% - var(--container-wide)) / 2) + 632px))"

/**
 * Apertura de la home: los banners de diseño (`HOME_HERO_BANNERS`, 1920×510,
 * ~3,76:1) a todo el ancho de la PANTALLA, con un solo bloque de texto a la
 * izquierda (`HomeGreeting`, que llega como `children`): la fecha, el saludo
 * (el `h1` de la página) y la frase motivacional, en blanco.
 *
 * Los banners se turnan cada `HOME_HERO_INTERVALO_MS` con un fundido de 700ms.
 * Son fondo: no tienen controles ni se anuncian. Con «reducir movimiento» se
 * queda en el primero.
 *
 * Mobile: la imagen arriba, a todo el ancho y completa (390px → ~104px de
 * alto); el texto debajo, en blanco sobre ink.
 *
 * Alto desde `lg:`: `100svh − 258px − --home-card-h`, mínimo 240px, para que
 * debajo asomen el titular y el comienzo de la noticia destacada (258px es el
 * chrome de 118px más los aires y el titular; ver `HomeView`).
 *
 * Sin zoom: cada banner se muestra entero, a la altura del hero y contra el
 * borde derecho; a la izquierda sigue el color de su borde (`fondo`). En
 * pantallas más altas que 3,76:1 sale más ancho que la ventana y pierde un
 * poco por la izquierda.
 *
 * La técnica full-bleed (`relative left-1/2 w-screen -translate-x-1/2`) no
 * depende del padding del ancestro y requiere `overflow-x: hidden` en `body`.
 *
 * El primer banner va con `priority`: es el LCP de la página.
 */
export function HomeHero({ children }: { children: React.ReactNode }) {
  const [actual, setActual] = React.useState(0)

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = window.setInterval(
      () => setActual((i) => (i + 1) % HOME_HERO_BANNERS.length),
      HOME_HERO_INTERVALO_MS
    )
    return () => window.clearInterval(id)
  }, [])

  return (
    <section className="relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-[var(--color-ink)] lg:flex lg:min-h-[max(240px,calc(100svh_-_258px_-_var(--home-card-h)))] lg:items-center">
      <div aria-hidden className="relative aspect-[1920/510] w-full lg:absolute lg:inset-0 lg:aspect-auto">
        {HOME_HERO_BANNERS.map((banner, index) => (
          <div
            key={banner.src}
            style={{ backgroundColor: banner.fondo }}
            className={cn(
              "absolute inset-0 transition-opacity duration-700 ease-in-out",
              index === actual ? "opacity-100" : "opacity-0"
            )}
          >
            <div className="absolute inset-0 lg:left-auto lg:aspect-[1920/510]">
              <Image
                src={banner.src}
                alt=""
                fill
                priority={index === 0}
                sizes="(min-width: 1024px) 70vw, 100vw"
                className="object-cover"
              />
            </div>
            {banner.velo ? (
              <div
                className="absolute inset-0 hidden lg:block"
                style={{ backgroundImage: VELO_TEXTO }}
              />
            ) : null}
          </div>
        ))}
      </div>

      <div className="relative mx-auto w-full max-w-[var(--container-wide)] px-6 py-5 text-[var(--color-on-ink)] lg:py-8">
        {children}
      </div>
    </section>
  )
}
