import { Download } from "lucide-react"

import { JdhButton } from "@/intranet/components/common/jdh-button"
import { cn } from "@/intranet/lib/utils"

import { documentoMeta } from "./documento-card"
import {
  MAPA_ENTRADA,
  MAPA_GRUPOS,
  MAPA_SALIDA,
} from "../mapa-procesos.config"
import type { GrupoProcesos } from "../mapa-procesos.config"
import type { Documento } from "../types"

/*
 * Las flechas de entrada y salida son el único azul del mapa: relleno con
 * texto blanco (7.5:1), como lo permite el token terciario. En móvil apuntan
 * hacia abajo, arriba y abajo de los grupos; desde `lg` quedan a los lados,
 * con el texto en vertical como en el mapa original.
 */
const FLECHA =
  "flex items-center justify-center bg-[var(--color-tertiary)] px-6 text-center text-sm font-semibold text-balance text-[var(--color-on-tertiary)] lg:w-20 lg:px-0 lg:py-8"

const FLECHA_ENTRADA =
  "pt-4 pb-9 [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_20px),50%_100%,0_calc(100%_-_20px))] lg:pr-5 lg:pb-8 lg:[clip-path:polygon(0_0,calc(100%_-_20px)_0,100%_50%,calc(100%_-_20px)_100%,0_100%)]"

const FLECHA_SALIDA =
  "pt-9 pb-9 [clip-path:polygon(0_0,50%_20px,100%_0,100%_calc(100%_-_20px),50%_100%,0_calc(100%_-_20px))] lg:pr-5 lg:pl-5 lg:[clip-path:polygon(0_0,calc(100%_-_20px)_0,100%_50%,calc(100%_-_20px)_100%,0_100%,20px_50%)]"

function Grupo({
  grupo,
  headingAs: Heading,
}: {
  grupo: GrupoProcesos
  headingAs: "h3" | "h4"
}) {
  // Los misionales van en ink: son la cadena que entrega el servicio y el
  // resto del mapa existe para sostenerla.
  const misional = grupo.id === "misionales"

  return (
    <section
      aria-labelledby={`mapa-${grupo.id}`}
      className={cn(
        "rounded-[var(--jdh-radius-md)] border p-4 sm:p-5",
        misional
          ? "border-[var(--color-ink-border)] bg-[var(--color-ink)] text-[var(--color-on-ink)]"
          : "border-border bg-muted text-foreground"
      )}
    >
      <Heading id={`mapa-${grupo.id}`} className="mb-3 text-base font-bold">
        {grupo.titulo}
      </Heading>
      <ul className="grid gap-3 sm:grid-cols-2">
        {grupo.procesos.map((proceso) => (
          <li
            key={proceso.nombre}
            className={cn(
              "rounded-[var(--jdh-radius-md)] border px-4 py-3",
              misional
                ? "border-transparent bg-[var(--color-paper)] text-[var(--color-on-paper)]"
                : "border-border bg-card text-[var(--color-text-secondary)]"
            )}
          >
            <p
              className={cn(
                "font-bold",
                misional ? "text-[var(--color-on-paper)]" : "text-foreground"
              )}
            >
              {proceso.nombre}
            </p>
            <p className="mt-1 text-sm">{proceso.alcance}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Mapa de procesos del SIG dibujado en la página. El contenido es fijo
 * (`mapa-procesos.config.ts`); del CMS solo sale el formato original para
 * descargar, con su código, versión y fecha de revisión.
 */
export function MapaProcesos({
  original,
  headingAs,
}: {
  /** Documento del CMS en `sig_mapa_procesos` con archivo, o `null`. */
  original: Documento | null
  headingAs: "h3" | "h4"
}) {
  return (
    <div className="space-y-4">
      <figure className="space-y-3">
        <div className="grid gap-3 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-stretch">
          <p className={cn(FLECHA, FLECHA_ENTRADA)}>
            <span className="sr-only">Entrada: </span>
            <span className="block lg:rotate-180 lg:[writing-mode:vertical-rl]">
              {MAPA_ENTRADA}
            </span>
          </p>
          <div className="space-y-3">
            {MAPA_GRUPOS.map((grupo) => (
              <Grupo key={grupo.id} grupo={grupo} headingAs={headingAs} />
            ))}
          </div>
          <p className={cn(FLECHA, FLECHA_SALIDA)}>
            <span className="sr-only">Salida: </span>
            <span className="block lg:[writing-mode:vertical-rl]">
              {MAPA_SALIDA}
            </span>
          </p>
        </div>
        <figcaption className="text-sm text-[var(--color-text-secondary)]">
          Las necesidades y expectativas de las partes interesadas entran a los
          procesos; lo que sale es el cumplimiento de sus requisitos.
        </figcaption>
      </figure>

      {original?.downloadUrl ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <JdhButton asChild variant="secondary">
            <a href={original.downloadUrl} download>
              <Download />
              Descargar el formato original
            </a>
          </JdhButton>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {documentoMeta(original)}
          </p>
        </div>
      ) : null}
    </div>
  )
}
