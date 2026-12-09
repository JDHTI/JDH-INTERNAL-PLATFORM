import { cn } from "@/intranet/lib/utils"

import type { Empleado } from "../types"

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
export const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
export const DIA_MS = 86_400_000
const nombres = new Intl.ListFormat("es", { style: "long", type: "conjunction" })

// Fechas como "YYYY-MM-DD" y aritmética en UTC: sin zona horaria de por
// medio, el día no se corre ni en el servidor ni en el navegador.
export function aMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number)
  return Date.UTC(y, m - 1, d)
}
export function aIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}
/** 0 = lunes … 6 = domingo. */
export function diaSemana(iso: string): number {
  return (new Date(aMs(iso)).getUTCDay() + 6) % 7
}
export function partes(iso: string) {
  const [, m, d] = iso.split("-").map(Number)
  return { mes: m - 1, dia: d }
}

/** Empleados por «MM-DD»: el año de nacimiento no importa para saber qué día se celebra. */
export function agruparPorDia(cumpleanos: Empleado[]): Map<string, Empleado[]> {
  const map = new Map<string, Empleado[]>()
  for (const empleado of cumpleanos) {
    if (!empleado.fechaNacimiento) continue
    const key = empleado.fechaNacimiento.slice(5)
    const lista = map.get(key)
    if (lista) lista.push(empleado)
    else map.set(key, [empleado])
  }
  return map
}

/** Alto de una fila, para que las listas midan un número exacto de filas. */
export const ALTO_FILA = 54

/**
 * Flecha chica para las listas de cumpleaños (semana / página): 28px, borde
 * fino, en vez del `JdhButton` de 36px, que pesaba más que el contenido.
 */
export const flechaClass =
  "inline-flex size-7 items-center justify-center rounded-[var(--jdh-radius-sm)] border border-border text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] [&_svg]:size-4"

/**
 * Un día con cumpleaños, como fila: la ficha de fecha (mes y día) y, si
 * cumple una sola persona, su nombre y cargo; si son varias, cuántas y sus
 * nombres. Abre el detalle del día (`CumpleanosDiaModal`), tenga una persona o
 * varias. Sin borde propio: vive dentro de una tarjeta que ya lo tiene.
 *
 * Hoy se destaca dos veces: la ficha va rellena del color de texto y la fila
 * lleva el fondo tenue de hover fijo, para que se encuentre de un vistazo.
 */
export function CumpleanosDiaItem({
  iso,
  empleados,
  esHoy,
  onOpen,
}: {
  iso: string
  empleados: Empleado[]
  esHoy: boolean
  onOpen: () => void
}) {
  const { mes, dia } = partes(iso)
  const cuando = esHoy ? "Hoy" : `${DIAS[diaSemana(iso)]} ${dia}`
  const una = empleados.length === 1

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={esHoy ? "date" : undefined}
      style={{ height: ALTO_FILA }}
      className={cn(
        "flex w-full items-center gap-3 rounded-[var(--jdh-radius-sm)] px-2 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ring)]",
        esHoy && "bg-accent"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 flex-col items-center justify-center rounded-[var(--jdh-radius-sm)] border leading-none",
          esHoy ? "border-transparent bg-foreground text-background" : "border-border bg-card"
        )}
      >
        <span className="text-[0.625rem] font-medium uppercase">{MESES_CORTOS[mes]}</span>
        <span className="mt-0.5 text-base font-bold">{dia}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {una ? empleados[0].nombre : `${empleados.length} cumpleaños`}
        </span>
        <span className="block truncate text-xs text-[var(--color-text-secondary)]">
          {cuando} ·{" "}
          {una ? empleados[0].cargo : nombres.format(empleados.map((empleado) => empleado.nombre))}
        </span>
      </span>
    </button>
  )
}
