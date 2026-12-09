"use client"

import * as React from "react"
import Autoplay from "embla-carousel-autoplay"
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import { useReducedMotion } from "motion/react"

import { JdhCard } from "@/intranet/components/cards/jdh-card"
import { InitialsAvatar } from "@/intranet/components/common/initials-avatar"
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/intranet/components/ui/carousel"

import { empleadoHref, formatFechaIngreso } from "../directorio.config"
import type { EmpleadoDetalle } from "../types"

/** Milisegundos entre avances automáticos, el mismo ritmo de los otros carruseles de la home. */
const AUTOPLAY_DELAY_MS = 5000

const controlClass =
  "inline-flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] [&_svg]:size-4"

/**
 * "Conoce a nuestros nuevos integrantes" en la columna derecha de la home,
 * debajo de los quinquenios: los últimos ingresos a la compañía según
 * `EmployeeDetail.hireDate` (`getNuevosIngresos`, recortado a
 * `NUEVOS_INGRESOS_LIMIT`).
 *
 * Un slider de una tarjeta a la vez (2026-12-09; apiladas ocupaban demasiado
 * alto): avanza solo cada 5s y debajo lleva un control de reproducción, con
 * anterior, pausa/reanudar y siguiente, más la posición («2 de 4»). La pausa
 * cumple WCAG 2.2.2 (contenido que se mueve solo); el autoplay también se
 * detiene con el puntero encima, y no arranca con `prefers-reduced-motion`.
 *
 * Cada tarjeta es la `JdhCard` centrada de siempre, enlazada al perfil:
 * avatar de 64px, nombre, cargo, área · sede y la fecha de ingreso.
 *
 * No renderiza nada si no hay ingresos con fecha conocida (directorio recién
 * sembrado, o el backend caído: `queries.ts` degrada a lista vacía).
 */
export function NuevosIngresos({
  empleados,
}: {
  empleados: EmpleadoDetalle[]
}) {
  const reduce = useReducedMotion()
  const puedeCiclar = empleados.length > 1
  const [api, setApi] = React.useState<CarouselApi>()
  const [actual, setActual] = React.useState(0)
  const [reproduciendo, setReproduciendo] = React.useState(true)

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

  React.useEffect(() => {
    if (!api) return
    const onSelect = () => setActual(api.selectedScrollSnap())
    onSelect()
    api.on("select", onSelect)
    return () => {
      api.off("select", onSelect)
    }
  }, [api])

  const tieneAutoplay = Boolean(api?.plugins().autoplay)

  const alternarReproduccion = () => {
    const autoplay = api?.plugins().autoplay
    if (!autoplay) return
    if (autoplay.isPlaying()) {
      autoplay.stop()
      setReproduciendo(false)
    } else {
      autoplay.play()
      setReproduciendo(true)
    }
  }

  if (empleados.length === 0) return null

  return (
    <section aria-labelledby="nuevos-integrantes" className="space-y-4">
      <h2 id="nuevos-integrantes" className="text-xl font-bold tracking-tight">
        Conoce a nuestros nuevos integrantes
      </h2>

      <Carousel
        data-lenis-prevent-horizontal
        setApi={setApi}
        opts={{ align: "start", loop: puedeCiclar }}
        plugins={plugins}
        aria-label="Nuevos integrantes"
      >
        <CarouselContent>
          {empleados.map((empleado, index) => (
            <CarouselItem
              key={empleado.id}
              aria-label={`${index + 1} de ${empleados.length}`}
            >
              <JdhCard href={empleadoHref(empleado.id)} size="sm">
                <JdhCard.Body className="items-center text-center">
                  <InitialsAvatar
                    name={empleado.nombre}
                    src={empleado.photoUrlGrande ?? empleado.photoUrl ?? undefined}
                    size="xl"
                    className="size-16 text-xl"
                  />
                  <JdhCard.Title className="mt-2">{empleado.nombre}</JdhCard.Title>
                  <JdhCard.Description>{empleado.cargo}</JdhCard.Description>
                  <JdhCard.Meta>
                    {[empleado.area, empleado.sede].filter(Boolean).join(" · ")}
                  </JdhCard.Meta>
                  {/* `w-full` porque el body centra sus hijos (`items-center`):
                      sin esto el divisor de `separated` mediría lo que mide el
                      texto, no el ancho de la tarjeta. */}
                  {empleado.fechaIngreso ? (
                    <JdhCard.Footer separated className="w-full justify-center">
                      <JdhCard.Meta>
                        Ingresó el {formatFechaIngreso(empleado.fechaIngreso)}
                      </JdhCard.Meta>
                    </JdhCard.Footer>
                  ) : null}
                </JdhCard.Body>
              </JdhCard>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      {puedeCiclar ? (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            aria-label="Integrante anterior"
            className={controlClass}
            onClick={() => api?.scrollPrev()}
          >
            <ChevronLeft />
          </button>
          {/* Siempre se pinta (sin diferencia entre servidor y navegador);
              queda deshabilitado mientras no hay autoplay: antes de montar,
              o con `prefers-reduced-motion`, donde no se agrega el plugin. */}
          <button
            type="button"
            aria-label={reproduciendo && tieneAutoplay ? "Pausar" : "Reanudar"}
            disabled={!tieneAutoplay}
            className={controlClass}
            onClick={alternarReproduccion}
          >
            {reproduciendo && tieneAutoplay ? <Pause /> : <Play />}
          </button>
          <button
            type="button"
            aria-label="Integrante siguiente"
            className={controlClass}
            onClick={() => api?.scrollNext()}
          >
            <ChevronRight />
          </button>
          <span
            aria-live="polite"
            className="ml-2 min-w-12 text-sm text-[var(--color-text-secondary)] tabular-nums"
          >
            {actual + 1} de {empleados.length}
          </span>
        </div>
      ) : null}
    </section>
  )
}
