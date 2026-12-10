import { Plus } from "lucide-react"
import Link from "next/link"

import { JdhButton } from "@/intranet/components/common/jdh-button"

import { formatNoticiaDate } from "../noticias.config"
import type { Noticia } from "../types"

/**
 * "Lo más reciente de JDH" de la home, debajo del contenido semanal. Réplica
 * de la sección del mismo nombre en la portada del blog (jdh-blog-ui,
 * `components/inicio/noticias-recientes.tsx`): una fila por publicación con
 * foto 3:2, título, el comienzo del resumen (desde `md`, dos líneas),
 * «categoría · fecha» y, desde `md`, «Leer más». Las filas
 * van separadas por líneas finas y toda la fila es el enlace.
 *
 * Diferencias con el blog, a propósito:
 * - Sin aparición al hacer scroll ni escalonado: la intranet va con MOTION 1,
 *   solo estados de hover.
 * - El título de sección mide lo mismo que «Todo lo que pasa en JDH».
 * - La fecha va en `--color-text-secondary`: el `--color-text-tertiary` del
 *   blog es neutral-500, que no pasa AA como texto (CLAUDE.md).
 * - `<img>` plano en vez de `next/image`: `next.config.ts` no declara
 *   `images.remotePatterns` para el CMS (mismo criterio que `ContenidoSemanal`).
 *
 * Incluye la noticia destacada si está entre las últimas (2026-12-10: con
 * pocas publicaciones, descartarla dejaba la sección vacía). Sin
 * publicaciones, no se renderiza.
 */
export function NoticiasRecientes({ noticias: recientes }: { noticias: Noticia[] }) {
  if (recientes.length === 0) return null

  return (
    <section aria-labelledby="noticias-recientes-titulo">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2
          id="noticias-recientes-titulo"
          className="text-2xl font-bold tracking-tight text-balance"
        >
          Lo más reciente de JDH
        </h2>
        {/* Desde `md` va junto al título; en celular, al final. */}
        <JdhButton asChild className="hidden md:inline-flex">
          <Link href="/noticias">
            Ver todas
            <Plus aria-hidden />
          </Link>
        </JdhButton>
      </div>

      <ul className="mt-6 border-b border-border">
        {recientes.map((noticia) => (
          <li key={noticia.id} className="border-t border-border">
            <Link
              href={`/noticias/${noticia.slug}`}
              className="group grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] items-start gap-x-4 gap-y-4 py-5 text-foreground transition-colors duration-150 hover:text-[var(--color-text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] md:gap-x-8"
            >
              <div className="relative aspect-[3/2] overflow-hidden rounded-[var(--jdh-radius-md)] bg-[var(--color-bg-subtle)]">
                {noticia.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={noticia.coverImage}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                ) : null}
              </div>
              <div className="flex min-w-0 flex-col gap-2 md:gap-3">
                <h3 className="max-w-[36ch] text-base leading-snug font-medium tracking-tight text-pretty md:text-xl">
                  {noticia.title}
                </h3>
                {/* El comienzo del resumen, dos líneas como máximo; en celular
                    no cabe junto a la foto chica. */}
                {noticia.excerpt ? (
                  <p className="hidden max-w-[70ch] text-sm text-[var(--color-text-secondary)] md:line-clamp-2">
                    {noticia.excerpt}
                  </p>
                ) : null}
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {noticia.category ? `${noticia.category} · ` : null}
                  <time dateTime={noticia.publishedAt}>
                    {formatNoticiaDate(noticia.publishedAt, "long")}
                  </time>
                </p>
              </div>
              <span
                aria-hidden
                className="hidden items-center gap-3 pt-1 font-medium whitespace-nowrap text-foreground md:inline-flex"
              >
                Leer más
                <Plus className="size-5 transition-transform duration-200 group-hover:rotate-90 motion-reduce:transition-none" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <JdhButton asChild size="lg" className="mt-6 w-full md:hidden">
        <Link href="/noticias">
          Ver todas las noticias
          <Plus aria-hidden />
        </Link>
      </JdhButton>
    </section>
  )
}
