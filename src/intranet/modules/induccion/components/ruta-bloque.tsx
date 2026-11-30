import type { Route } from "next"
import Link from "next/link"
import { Lock } from "lucide-react"

import { cn } from "@/intranet/lib/utils"

import { ESTADO_LABEL, pasoHref, TIPO_LABEL } from "../induccion.config"
import type { PasoResumen, RutaProgreso } from "../types"
import { EstadoPasoIcono } from "./estado-paso"

function detallePaso(paso: PasoResumen): string {
  const partes = [TIPO_LABEL[paso.tipo]]
  if (paso.tieneEvaluacion) {
    partes.push(
      paso.puntajeMinimo !== null
        ? `Evaluación, mínimo ${paso.puntajeMinimo} %`
        : "Evaluación"
    )
  }
  if (paso.mejorPuntaje !== null) partes.push(`Mejor puntaje ${paso.mejorPuntaje} %`)
  return partes.join(" · ")
}

function PasoFila({ paso, numero }: { paso: PasoResumen; numero: number }) {
  const bloqueado = paso.estado === "bloqueado"
  const contenido = (
    <>
      <span className="w-5 pt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
        {numero}
      </span>
      <EstadoPasoIcono estado={paso.estado} />
      <span className="min-w-0 flex-1 space-y-1">
        <span
          className={cn(
            "block font-medium text-pretty",
            bloqueado && "text-muted-foreground"
          )}
        >
          {paso.titulo}
        </span>
        <span className="block text-sm text-muted-foreground">
          {detallePaso(paso)}
        </span>
      </span>
      <span className="shrink-0 pt-0.5 text-sm font-medium">
        {ESTADO_LABEL[paso.estado]}
      </span>
    </>
  )

  return (
    <li>
      {bloqueado ? (
        <div className="flex items-start gap-3 px-4 py-4 sm:gap-4">
          {contenido}
        </div>
      ) : (
        <Link
          href={pasoHref(paso.id) as Route}
          className="flex items-start gap-3 px-4 py-4 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:gap-4"
        >
          {contenido}
        </Link>
      )}
    </li>
  )
}

function Progreso({ completos, total }: { completos: number; total: number }) {
  const porcentaje = total > 0 ? Math.round((completos / total) * 100) : 0
  return (
    <div className="max-w-sm space-y-2">
      <p className="text-sm font-medium">
        {completos} de {total} {total === 1 ? "paso completo" : "pasos completos"}
      </p>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-foreground"
          style={{ width: `${porcentaje}%` }}
        />
      </div>
    </div>
  )
}

/**
 * Una ruta con sus tramos y pasos, numerados de corrido. Un paso bloqueado no
 * es enlace: la API lo rechazaría, y la fila ya dice qué falta.
 */
export function RutaBloque({
  ruta,
  eyebrow,
  avisoBloqueo,
}: {
  ruta: RutaProgreso
  eyebrow: string
  /** Qué falta para que se habilite, si la ruta entera está bloqueada. */
  avisoBloqueo?: string
}) {
  const headingId = `ruta-${ruta.slug}`
  // Número del primer paso de cada tramo: la numeración sigue de un tramo al otro.
  const inicios = ruta.tramos.map((_, index) =>
    ruta.tramos
      .slice(0, index)
      .reduce((total, tramo) => total + tramo.pasos.length, 1)
  )

  return (
    <section aria-labelledby={headingId} className="space-y-6">
      <header className="space-y-3">
        <p className="font-mono text-xs tracking-[0.08em] text-muted-foreground uppercase">
          {eyebrow}
        </p>
        <h2
          id={headingId}
          className="text-2xl font-bold tracking-tight text-balance sm:text-3xl"
        >
          {ruta.titulo}
        </h2>
        {ruta.descripcion ? (
          <p className="text-muted-foreground">{ruta.descripcion}</p>
        ) : null}
        <Progreso completos={ruta.pasosCompletos} total={ruta.totalPasos} />
        {ruta.bloqueada && avisoBloqueo ? (
          <p className="flex items-center gap-2 text-sm font-medium">
            <Lock aria-hidden className="size-4" />
            {avisoBloqueo}
          </p>
        ) : null}
      </header>

      {ruta.tramos.map((tramo, tramoIndex) => (
        <div key={tramo.id} className="space-y-3">
          <h3 className="font-bold">{tramo.titulo}</h3>
          <ol className="divide-y divide-border rounded-[var(--jdh-radius-md)] border border-border">
            {tramo.pasos.map((paso, pasoIndex) => (
              <PasoFila
                key={paso.id}
                paso={paso}
                numero={inicios[tramoIndex] + pasoIndex}
              />
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}
