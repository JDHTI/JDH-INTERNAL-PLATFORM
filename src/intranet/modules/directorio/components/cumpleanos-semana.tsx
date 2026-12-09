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
  ALTO_FILA,
  CumpleanosDiaItem,
  DIA_MS,
  diaSemana,
  flechaClass,
  MESES_LARGOS,
  partes,
} from "./cumpleanos-dia-item"
import { CumpleanosDiaModal } from "./cumpleanos-dia-modal"

/** Días por página: lo que cabe en la casilla sin desplazar. */
const POR_PAGINA = 3

function lunesDe(iso: string): string {
  return aIso(aMs(iso) - diaSemana(iso) * DIA_MS)
}

/** «Semana del 7 al 13 de diciembre» / «Semana del 29 de diciembre al 4 de enero». */
function rotuloSemana(lunes: string, domingo: string): string {
  const a = partes(lunes)
  const b = partes(domingo)
  const inicio = a.mes === b.mes ? `${a.dia}` : `${a.dia} de ${MESES_LARGOS[a.mes]}`
  return `Semana del ${inicio} al ${b.dia} de ${MESES_LARGOS[b.mes]}`
}

/**
 * Casilla de cumpleaños de la home: los días de una semana (lunes a domingo)
 * en que alguien cumple años, uno por fila (`CumpleanosDiaItem`); cada fila
 * abre el detalle del día en `CumpleanosDiaModal`. Las flechas cambian de
 * semana; «Ver todos» lleva al calendario en `/directorio/cumpleanos`.
 *
 * Sin desplazamiento: tres días por página y, si la semana trae más, puntos
 * para pasar de página. Abre en la semana de hoy y en la página donde está
 * hoy, con hoy destacado.
 *
 * `hoy` llega del servidor (fecha de Colombia, `hoy()` de inicio): así la
 * semana inicial es la misma en el render del servidor y en el navegador.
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
  const semanaActual = lunesDe(hoy)

  const diasConCumpleanos = (lunes: string) =>
    Array.from({ length: 7 }, (_, i) => aIso(aMs(lunes) + i * DIA_MS))
      .map((iso) => ({ iso, empleados: porDia.get(iso.slice(5)) ?? [] }))
      .filter((dia) => dia.empleados.length > 0)

  // Página inicial: la que contiene hoy (o la primera, si hoy nadie cumple).
  const [vista, setVista] = React.useState(() => {
    const indiceHoy = diasConCumpleanos(semanaActual).findIndex((d) => d.iso >= hoy)
    return { lunes: semanaActual, pagina: Math.max(0, Math.floor(indiceHoy / POR_PAGINA)) }
  })
  const [diaAbierto, setDiaAbierto] = React.useState<string | null>(null)

  const dias = diasConCumpleanos(vista.lunes)
  const paginas = Math.ceil(dias.length / POR_PAGINA)
  const visibles = dias.slice(vista.pagina * POR_PAGINA, (vista.pagina + 1) * POR_PAGINA)
  const domingo = aIso(aMs(vista.lunes) + 6 * DIA_MS)
  const cambiarSemana = (delta: number) =>
    setVista((v) => ({ lunes: aIso(aMs(v.lunes) + delta * 7 * DIA_MS), pagina: 0 }))

  return (
    <section
      aria-labelledby="cumpleanos-semana"
      className={cn(
        "flex flex-col rounded-[var(--jdh-radius-md)] border border-border bg-card p-4",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-3 px-2">
        <h2 id="cumpleanos-semana" className="text-sm font-bold">
          Cumpleaños
        </h2>
        <Link
          href={"/directorio/cumpleanos" as Route}
          className="text-xs font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          Ver todos
        </Link>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 px-2">
        <p aria-live="polite" className="text-xs text-[var(--color-text-secondary)]">
          {rotuloSemana(vista.lunes, domingo)}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label="Semana anterior" className={flechaClass} onClick={() => cambiarSemana(-1)}>
            <ChevronLeft />
          </button>
          <button type="button" aria-label="Semana siguiente" className={flechaClass} onClick={() => cambiarSemana(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>

      {visibles.length > 0 ? (
        <ul
          className="mt-2 space-y-1"
          style={{ minHeight: POR_PAGINA * ALTO_FILA + (POR_PAGINA - 1) * 4 }}
        >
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
          Nadie cumple años {vista.lunes === semanaActual ? "esta" : "esa"} semana.
        </p>
      )}

      {paginas > 1 ? (
        <div className="mt-auto flex justify-center gap-0.5 pt-1">
          {Array.from({ length: paginas }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Página ${i + 1} de ${paginas}`}
              aria-current={i === vista.pagina ? "page" : undefined}
              onClick={() => setVista((v) => ({ ...v, pagina: i }))}
              className="group flex size-5 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
            >
              <span
                className={cn(
                  "size-1.5 rounded-full transition-colors",
                  i === vista.pagina ? "bg-foreground" : "bg-[var(--color-border-strong)] group-hover:bg-foreground/60"
                )}
              />
            </button>
          ))}
        </div>
      ) : null}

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
