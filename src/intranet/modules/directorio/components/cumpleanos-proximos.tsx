"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import type { Empleado } from "../types"
import {
  agruparPorDia,
  aIso,
  aMs,
  CumpleanosDiaItem,
  DIA_MS,
  diaSemana,
  flechaClass,
  MESES_LARGOS,
  partes,
} from "./cumpleanos-dia-item"
import { CumpleanosDiaModal } from "./cumpleanos-dia-modal"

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
 * Cumpleaños de la semana en `/directorio/cumpleanos`, al lado del
 * calendario del mes: los días de lunes a domingo en que alguien cumple
 * años, agrupados por día como en la casilla de la home (`CumpleanosDiaItem`,
 * cada fila abre `CumpleanosDiaModal`). Una semana trae como mucho siete días,
 * que caben en el alto del calendario, así que no hay desplazamiento. Las
 * flechas cambian de semana; arranca en la semana de hoy, con hoy destacado.
 */
export function CumpleanosProximos({
  hoy,
  cumpleanos,
}: {
  /** "YYYY-MM-DD" de hoy en Colombia. */
  hoy: string
  cumpleanos: Empleado[]
}) {
  const porDia = React.useMemo(() => agruparPorDia(cumpleanos), [cumpleanos])
  const semanaActual = lunesDe(hoy)
  const [lunes, setLunes] = React.useState(semanaActual)
  const [diaAbierto, setDiaAbierto] = React.useState<string | null>(null)

  const semana = Array.from({ length: 7 }, (_, i) => aIso(aMs(lunes) + i * DIA_MS))
  const dias = semana
    .map((iso) => ({ iso, empleados: porDia.get(iso.slice(5)) ?? [] }))
    .filter((dia) => dia.empleados.length > 0)
  const cambiarSemana = (delta: number) => setLunes((l) => aIso(aMs(l) + delta * 7 * DIA_MS))

  return (
    <section aria-labelledby="cumpleanos-proximos">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="cumpleanos-proximos" className="text-base font-bold">
            Cumpleaños de la semana
          </h2>
          <p aria-live="polite" className="text-sm text-[var(--color-text-secondary)]">
            {rotuloSemana(semana[0], semana[6])}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Semana anterior" className={flechaClass} onClick={() => cambiarSemana(-1)}>
            <ChevronLeft />
          </button>
          <button type="button" aria-label="Semana siguiente" className={flechaClass} onClick={() => cambiarSemana(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>

      {dias.length > 0 ? (
        // Filas pegadas (sin `space-y`): siete de 54px más el encabezado
        // miden lo mismo que el calendario de al lado (440px).
        <ul className="mt-2">
          {dias.map(({ iso, empleados }) => (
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
        <p className="mt-4 text-sm text-[var(--color-text-secondary)]">
          Nadie cumple años {lunes === semanaActual ? "esta" : "esa"} semana.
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
