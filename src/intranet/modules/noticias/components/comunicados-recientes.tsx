import type { Route } from "next"
import Link from "next/link"

import { cn } from "@/intranet/lib/utils"

import { zonaLabel } from "../noticias.config"
import type { Noticia } from "../types"

const fecha = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota",
  day: "numeric",
  month: "short",
})

/**
 * «Comunicados recientes» de la columna derecha de la home, debajo de los
 * quinquenios: los últimos comunicados (`getUltimosComunicados`), solo texto,
 * con su fecha y su zona. Contenido que cambia de semana a semana, a
 * diferencia de la columna vacía que quedaba ahí.
 *
 * Server Component. Devuelve `null` si no hay comunicados (CMS sin sembrar o
 * caído), igual que el resto de bloques de la home.
 */
export function ComunicadosRecientes({
  comunicados,
  className,
}: {
  comunicados: Noticia[]
  className?: string
}) {
  if (comunicados.length === 0) return null

  return (
    <section
      aria-labelledby="comunicados-recientes"
      className={cn(
        "rounded-[var(--jdh-radius-md)] border border-border bg-card p-5",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="comunicados-recientes" className="text-base font-bold">
          Comunicados recientes
        </h2>
        <Link
          href={"/noticias?tipo=comunicado" as Route}
          className="text-xs font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          Ver todos
        </Link>
      </div>
      <ul className="mt-3 divide-y divide-border">
        {comunicados.map((comunicado) => (
          <li key={comunicado.id}>
            <Link
              href={`/noticias/${comunicado.slug}` as Route}
              className="group block py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
            >
              <span className="line-clamp-2 text-sm font-semibold group-hover:underline group-hover:underline-offset-4">
                {comunicado.title}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                <time dateTime={comunicado.publishedAt}>
                  {fecha.format(new Date(comunicado.publishedAt))}
                </time>
                {" · "}
                {zonaLabel(comunicado.zona)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
