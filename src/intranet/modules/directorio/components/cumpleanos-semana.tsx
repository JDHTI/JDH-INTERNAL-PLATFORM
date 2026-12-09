"use client"

import * as React from "react"
import type { Route } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { JdhButton } from "@/intranet/components/common/jdh-button"
import { cn } from "@/intranet/lib/utils"

import { empleadoHref } from "../directorio.config"
import type { Empleado } from "../types"

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
const DIA_MS = 86_400_000

// Fechas como "YYYY-MM-DD" y aritmética en UTC: sin zona horaria de por
// medio, el día no se corre ni en el servidor ni en el navegador.
function aMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number)
  return Date.UTC(y, m - 1, d)
}
function aIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}
/** 0 = lunes … 6 = domingo. */
function diaSemana(iso: string): number {
  return (new Date(aMs(iso)).getUTCDay() + 6) % 7
}
function lunesDe(iso: string): string {
  return aIso(aMs(iso) - diaSemana(iso) * DIA_MS)
}
function partes(iso: string) {
  const [, m, d] = iso.split("-").map(Number)
  return { mes: m - 1, dia: d }
}

/** «Del 8 al 14 de diciembre» / «Del 29 de diciembre al 4 de enero». */
function rango(lunes: string, domingo: string): string {
  const a = partes(lunes)
  const b = partes(domingo)
  const inicio = a.mes === b.mes ? `${a.dia}` : `${a.dia} de ${MESES_LARGOS[a.mes]}`
  return `Del ${inicio} al ${b.dia} de ${MESES_LARGOS[b.mes]}`
}

/**
 * Casilla de cumpleaños de la home, como lista y no como grilla de mes: cada
 * fila es una persona con una ficha de fecha (mes y día), su nombre, el día y
 * su cargo, y su sede. Arranca en la semana actual (lunes a domingo) y las
 * flechas avanzan o retroceden de a una semana; el calendario completo del
 * mes sigue en `/directorio/cumpleanos` («Ver todos»).
 *
 * Una semana puede traer más personas de las que caben en la casilla (que
 * mide lo mismo que el video y la noticia, ver `HomeSlider`): la lista se
 * desplaza por dentro, con una barra fina en el color de los bordes, la misma
 * en claro y en oscuro.
 *
 * `hoy` llega del servidor (fecha de Colombia, `hoy()` de inicio): así la
 * semana inicial es la misma en el render del servidor y en el navegador.
 * Se agrupa por «MM-DD»: el año de nacimiento no importa para saber qué día
 * se celebra.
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
  const semanaActual = lunesDe(hoy)
  const [lunes, setLunes] = React.useState(semanaActual)

  const porDia = React.useMemo(() => {
    const map = new Map<string, Empleado[]>()
    for (const empleado of cumpleanos) {
      if (!empleado.fechaNacimiento) continue
      const key = empleado.fechaNacimiento.slice(5)
      const lista = map.get(key)
      if (lista) lista.push(empleado)
      else map.set(key, [empleado])
    }
    return map
  }, [cumpleanos])

  const dias = Array.from({ length: 7 }, (_, i) => aIso(aMs(lunes) + i * DIA_MS))
  const filas = dias.flatMap((iso) =>
    (porDia.get(iso.slice(5)) ?? []).map((empleado) => ({ iso, empleado }))
  )
  const esEstaSemana = lunes === semanaActual

  return (
    <section
      aria-labelledby="cumpleanos-semana"
      className={cn(
        "flex flex-col rounded-[var(--jdh-radius-md)] border border-border bg-card p-5",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cumpleanos-semana" className="text-base font-bold">
          Cumpleaños
        </h2>
        <Link
          href={"/directorio/cumpleanos" as Route}
          className="text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          Ver todos
        </Link>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm text-[var(--color-text-secondary)]">
          {esEstaSemana ? "Esta semana · " : ""}
          {rango(dias[0], dias[6])}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <JdhButton
            variant="secondary"
            size="icon-sm"
            aria-label="Semana anterior"
            onClick={() => setLunes((l) => aIso(aMs(l) - 7 * DIA_MS))}
          >
            <ChevronLeft />
          </JdhButton>
          <JdhButton
            variant="secondary"
            size="icon-sm"
            aria-label="Semana siguiente"
            onClick={() => setLunes((l) => aIso(aMs(l) + 7 * DIA_MS))}
          >
            <ChevronRight />
          </JdhButton>
        </div>
      </div>

      {filas.length > 0 ? (
        <ul className="-mx-2 mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 [scrollbar-color:var(--color-border-strong)_transparent] [scrollbar-width:thin]">
          {filas.map(({ iso, empleado }) => {
            const { mes, dia } = partes(iso)
            const esHoy = iso === hoy
            return (
              <li key={`${iso}-${empleado.id}`}>
                <Link
                  href={empleadoHref(empleado.id) as Route}
                  className="flex items-center gap-4 rounded-md py-2 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-12 shrink-0 flex-col items-center justify-center rounded-[var(--jdh-radius-sm)] border leading-none",
                      esHoy
                        ? "border-transparent bg-foreground text-background"
                        : "border-border bg-card"
                    )}
                  >
                    <span className="text-[0.6875rem] font-medium uppercase">
                      {MESES_CORTOS[mes]}
                    </span>
                    <span className="mt-1 text-lg font-bold">{dia}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {empleado.nombre}
                    </span>
                    <span className="block truncate text-xs text-[var(--color-text-secondary)]">
                      {esHoy ? "Hoy" : `${DIAS[diaSemana(iso)]} ${dia}`}
                      {empleado.cargo ? ` · ${empleado.cargo}` : ""}
                    </span>
                    {empleado.sede ? (
                      <span className="block truncate text-xs text-[var(--color-text-secondary)]">
                        {empleado.sede}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-4 flex-1 text-sm text-[var(--color-text-secondary)]">
          Nadie cumple años {esEstaSemana ? "esta" : "esa"} semana.
        </p>
      )}
    </section>
  )
}
