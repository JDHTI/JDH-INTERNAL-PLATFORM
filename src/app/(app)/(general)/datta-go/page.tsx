import { ArrowRight } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { JdhButton } from "@/intranet/components/common/jdh-button"
import { DATTA_GO, DATTA_GO_PILLARS } from "@/shared/config/datta-go"

export const metadata: Metadata = { title: DATTA_GO.name }

/**
 * `/datta-go`: DATTA GO explained for anyone in the intranet, whether or not
 * they work in it. The workspace guide (`/workspace`) explains it to the
 * people inside; this page is the general overview, with the same copy
 * (`shared/config/datta-go.ts`).
 *
 * Static, server-rendered, no data. The logo sits on an ink band like the
 * home's featured news, so it carries the page the way the PIPOL logo
 * carries the header.
 */
export default function DattaGoPage() {
  return (
    <div className="space-y-12">
      <section
        aria-labelledby="datta-go-titulo"
        className="rounded-[var(--jdh-radius-lg)] border border-transparent bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-12 dark:border-[var(--color-ink-border)]"
      >
        <h1 id="datta-go-titulo">
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG at its own size */}
          <img
            src={DATTA_GO.logo.onDark}
            alt={DATTA_GO.name}
            width={213}
            height={64}
            className="h-12 w-auto sm:h-16"
          />
        </h1>
        <p className="mt-6 max-w-[52ch] text-lg text-balance sm:text-xl">
          {DATTA_GO.description}
        </p>
        <p className="mt-3 max-w-[60ch] text-sm text-[var(--color-on-ink-muted)] sm:text-base">
          Reúne el trabajo diario de las áreas que hoy está repartido entre
          sistemas y archivos. Cada área tiene sus módulos, como proyectos,
          cotizaciones, apoyos, PQRSF o gestión documental.
        </p>
        <JdhButton asChild variant="primary-on-ink" className="mt-8">
          <Link href="/workspace">
            Ir a mi espacio de trabajo
            <ArrowRight aria-hidden />
          </Link>
        </JdhButton>
      </section>

      <section aria-labelledby="datta-go-que-reune" className="space-y-6">
        <h2 id="datta-go-que-reune" className="text-2xl font-bold tracking-tight">
          Qué reúne
        </h2>
        <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
          {DATTA_GO_PILLARS.map((pillar) => (
            <li key={pillar.key} className="space-y-2 border-t border-border py-5">
              <h3 className="font-bold">{pillar.title}</h3>
              <p className="text-sm text-[var(--color-text-secondary)]">{pillar.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="datta-go-quien"
        className="grid gap-x-8 gap-y-6 lg:grid-cols-2"
      >
        <div className="space-y-3">
          <h2 id="datta-go-quien" className="text-2xl font-bold tracking-tight">
            Quién entra
          </h2>
          <p className="max-w-[60ch] text-[var(--color-text-secondary)]">
            Cada persona entra a las áreas en las que participa, y dentro de
            cada una ve los módulos que su rol le permite. Si necesitas un área
            que no ves, pídele acceso a su responsable o a un administrador de
            la plataforma.
          </p>
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-bold tracking-tight">Cómo se entra</h2>
          <p className="max-w-[60ch] text-[var(--color-text-secondary)]">
            Desde PIPOL: el menú {DATTA_GO.name} de la barra superior o «Mi
            espacio de trabajo» en tu menú de usuario. Adentro, eliges el área
            en el selector de la barra lateral, y con «Volver a PIPOL», en su
            pie, regresas a la intranet.
          </p>
        </div>
      </section>
    </div>
  )
}
