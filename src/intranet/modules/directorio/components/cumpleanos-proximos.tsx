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
  flechaClass,
} from "./cumpleanos-dia-item"
import { CumpleanosDiaModal } from "./cumpleanos-dia-modal"

/** Días por página: con cinco, la página entra en pantalla sin desplazarse. */
const POR_PAGINA = 5

/**
 * «Próximos cumpleaños» de `/directorio/cumpleanos`: los días con cumpleaños
 * de los próximos doce meses, desde hoy, agrupados por día como en la casilla
 * de la home (`CumpleanosDiaItem`, cada fila abre `CumpleanosDiaModal`). Cinco
 * días por página, con flechas, en vez de una lista larga que obligaba a
 * desplazar la página. La primera página arranca en hoy, destacado.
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
  const dias = React.useMemo(
    () =>
      Array.from({ length: 366 }, (_, i) => aIso(aMs(hoy) + i * DIA_MS))
        .map((iso) => ({ iso, empleados: porDia.get(iso.slice(5)) ?? [] }))
        .filter((dia) => dia.empleados.length > 0),
    [hoy, porDia]
  )
  const [pagina, setPagina] = React.useState(0)
  const [diaAbierto, setDiaAbierto] = React.useState<string | null>(null)

  const paginas = Math.max(1, Math.ceil(dias.length / POR_PAGINA))
  const visibles = dias.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)

  return (
    <section aria-labelledby="cumpleanos-proximos">
      <div className="flex items-center justify-between gap-3">
        <h2 id="cumpleanos-proximos" className="text-base font-bold">
          Próximos cumpleaños
        </h2>
        {paginas > 1 ? (
          <div className="flex items-center gap-2">
            <span aria-live="polite" className="text-xs text-[var(--color-text-secondary)]">
              {pagina + 1} de {paginas}
            </span>
            <button
              type="button"
              aria-label="Página anterior"
              disabled={pagina === 0}
              className={flechaClass}
              onClick={() => setPagina((p) => p - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Página siguiente"
              disabled={pagina === paginas - 1}
              className={flechaClass}
              onClick={() => setPagina((p) => p + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        ) : null}
      </div>

      <ul className="mt-3 space-y-1">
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
