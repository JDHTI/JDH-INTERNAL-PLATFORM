import type { Metadata } from "next"
import Link from "next/link"

import { JdhButton } from "@/intranet/components/common/jdh-button"
import { DATTA_GO, DATTA_GO_PILLARS, DATTA_GO_SCOPE } from "@/shared/config/datta-go"

export const metadata: Metadata = { title: DATTA_GO.name }

/**
 * `/datta-go`: the one place that explains DATTA GO, for anyone in the
 * intranet. The workspace itself has no guide any more: `/workspace` sends
 * each person straight to their default area.
 *
 * Read top to bottom as a story: what it is, what it covers today, where it
 * is going, what it stands on and how to get in. Static, server-rendered, no
 * data. The logo sits on an ink band like the home's featured news, so it
 * carries the page the way the PIPOL logo carries the header.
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
        <JdhButton asChild variant="primary-on-ink" className="mt-8">
          <Link href="/workspace">Entrar a mi área</Link>
        </JdhButton>
      </section>

      {/* Today and the goal side by side: the gap between them is the point. */}
      <section
        aria-label="Alcance"
        className="grid gap-x-12 gap-y-10 lg:grid-cols-[3fr_2fr]"
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <h2 id="datta-go-hoy" className="text-2xl font-bold tracking-tight">
              Qué reúne hoy
            </h2>
            <p className="max-w-[60ch] text-[var(--color-text-secondary)]">
              Empezó por las áreas de abastecimiento y comercial: los aplicativos que usaban por
              separado, entre sistemas y archivos, ahora están aquí.
            </p>
          </div>
          <dl className="divide-y divide-border border-y border-border">
            {DATTA_GO_SCOPE.map((item) => (
              <div key={item.key} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                <dt className="font-bold">{item.area}</dt>
                <dd className="text-[var(--color-text-secondary)]">{item.body}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-[60ch] text-sm text-[var(--color-text-secondary)]">
            Otras áreas ya usan aquí los módulos comunes, como proyectos, PQRSF, planes de acción o
            formatos del sistema de gestión.
          </p>
        </div>

        <div className="space-y-2 lg:border-l lg:border-border lg:pl-12">
          <h2 id="datta-go-meta" className="text-2xl font-bold tracking-tight">
            Hacia dónde va
          </h2>
          <p className="max-w-[60ch] text-[var(--color-text-secondary)]">
            La meta es que la operación de toda la empresa se gestione desde {DATTA_GO.name}. Cada
            área que se suma trae sus aplicativos y sus procesos, y trabaja sobre los mismos datos
            que las demás.
          </p>
        </div>
      </section>

      <section aria-labelledby="datta-go-base" className="space-y-6">
        <h2 id="datta-go-base" className="text-2xl font-bold tracking-tight">
          Sobre qué funciona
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

      <section aria-labelledby="datta-go-entrar" className="space-y-3">
        <h2 id="datta-go-entrar" className="text-2xl font-bold tracking-tight">
          Cómo se entra
        </h2>
        <div className="grid max-w-[120ch] gap-x-8 gap-y-3 text-[var(--color-text-secondary)] lg:grid-cols-2">
          <p>
            Desde PIPOL, con el menú {DATTA_GO.name} de la barra superior (en el teléfono, al final
            de «Explorar todo») o con «Entrar a {DATTA_GO.name}» en tu menú de usuario. Entras
            directo a tu área predeterminada, y ves los módulos que tu rol permite en ella.
          </p>
          <p>
            Si participas en varias áreas, cambias de una a otra con el selector de la barra
            lateral. Un administrador de la plataforma define cuál es tu área predeterminada; si
            necesitas otra, o un área que no ves, pídeselo a TI.
          </p>
        </div>
      </section>
    </div>
  )
}
