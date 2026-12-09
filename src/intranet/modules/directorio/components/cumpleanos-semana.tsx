"use client"

import * as React from "react"
import type { Route } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/intranet/lib/utils"

import type { Empleado } from "../types"
import {
  agruparPorDia,
  aIso,
  aMs,
  CumpleanosDiaItem,
  DIA_MS,
  flechaClass,
} from "./cumpleanos-dia-item"
import { CumpleanosDiaModal } from "./cumpleanos-dia-modal"

/** Días a la vista: lo que cabe en la casilla sin desplazar. */
const A_LA_VISTA = 3
/** Cuánto se puede retroceder desde hoy, para ver cumpleaños recientes. */
const DIAS_ATRAS = 30
const DIAS_ADELANTE = 365

/**
 * Casilla de cumpleaños de la home: los tres próximos días en que alguien
 * cumple años, empezando por hoy, uno por fila (`CumpleanosDiaItem`); cada
 * fila abre el detalle del día en `CumpleanosDiaModal`. Las flechas corren la
 * vista de a tres días con cumpleaños, hacia adelante o hasta un mes atrás.
 * «Ver todos» lleva al calendario y la semana completa en
 * `/directorio/cumpleanos`.
 *
 * Sin rótulo de semana ni desplazamiento: siempre tres tarjetas, y la primera
 * es hoy (destacado) o el próximo día con cumpleaños.
 *
 * `hoy` llega del servidor (fecha de Colombia, `hoy()` de inicio): así la
 * vista inicial es la misma en el render del servidor y en el navegador.
 */
export function CumpleanosSemana({
  hoy,
  cumpleanos,
  className,
}: {
  /** "YYYY-MM-DD" de hoy en Colombia. */
  hoy: string
  /** Todos los empleados con fecha de nacimiento registrada. */
  cumpleanos: Empleado[]
  className?: string
}) {
  const porDia = React.useMemo(() => agruparPorDia(cumpleanos), [cumpleanos])
  const dias = React.useMemo(
    () =>
      Array.from({ length: DIAS_ATRAS + DIAS_ADELANTE }, (_, i) =>
        aIso(aMs(hoy) + (i - DIAS_ATRAS) * DIA_MS)
      )
        .map((iso) => ({ iso, empleados: porDia.get(iso.slice(5)) ?? [] }))
        .filter((dia) => dia.empleados.length > 0),
    [hoy, porDia]
  )
  // Primer día a la vista: hoy, o el siguiente con cumpleaños.
  const inicioHoy = Math.max(0, dias.findIndex((dia) => dia.iso >= hoy))
  const [inicio, setInicio] = React.useState(inicioHoy)
  const [diaAbierto, setDiaAbierto] = React.useState<string | null>(null)

  const visibles = dias.slice(inicio, inicio + A_LA_VISTA)
  const mover = (delta: number) =>
    setInicio((i) => Math.min(Math.max(0, i + delta), Math.max(0, dias.length - A_LA_VISTA)))

  return (
    <section
      aria-labelledby="cumpleanos-semana"
      className={cn(
        "flex flex-col rounded-[var(--jdh-radius-md)] border border-border bg-card p-4",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 px-2">
        <h2 id="cumpleanos-semana" className="text-base font-bold">
          Cumpleaños
        </h2>
        <div className="flex items-center gap-3">
          <Link
            href={"/directorio/cumpleanos" as Route}
            className="text-xs font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
          >
            Ver todos
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Cumpleaños anteriores"
              disabled={inicio === 0}
              className={flechaClass}
              onClick={() => mover(-A_LA_VISTA)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Cumpleaños siguientes"
              disabled={inicio + A_LA_VISTA >= dias.length}
              className={flechaClass}
              onClick={() => mover(A_LA_VISTA)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>

      {visibles.length > 0 ? (
        // Centradas en el alto que sobra bajo el encabezado, no pegadas arriba.
        <ul aria-live="polite" className="mt-3 flex flex-1 flex-col justify-center gap-2">
          {visibles.map(({ iso, empleados }) => (
            <li key={iso}>
              <CumpleanosDiaItem
                iso={iso}
                empleados={empleados}
                esHoy={iso === hoy}
                onOpen={() => setDiaAbierto(iso)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 px-2 text-sm text-[var(--color-text-secondary)]">
          No hay cumpleaños próximos registrados.
        </p>
      )}

      <CumpleanosDiaModal
        open={diaAbierto !== null}
        onOpenChange={(open) => {
          if (!open) setDiaAbierto(null)
        }}
        fecha={diaAbierto}
        empleados={diaAbierto ? (porDia.get(diaAbierto.slice(5)) ?? []) : []}
      />
    </section>
  )
}
