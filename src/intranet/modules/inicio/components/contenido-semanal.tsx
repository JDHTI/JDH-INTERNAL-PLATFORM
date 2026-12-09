import type { Route } from "next"
import Link from "next/link"

import { jdhButtonVariants } from "@/intranet/components/common/jdh-button"
import { ArticleBody } from "@/intranet/components/content/article-body"
import { cn } from "@/intranet/lib/utils"

import type { ContenidoSemanal as ContenidoSemanalData } from "../types"

/**
 * Bloque editorial semanal de la home (contenido genérico configurable desde
 * Strapi, p. ej. un mini-texto de salud mental/bienestar) — ver
 * `getContenidoSemanal`.
 *
 * SIN contenedor a propósito: nada de borde/fondo/padding de card — es
 * contenido limpio tipo blog, no un panel más entre los paneles con borde de
 * la columna vecina (`ProximosEventos`). El título del
 * tópico semanal (`contenido.title`) se muestra grande (`text-2xl`/`text-3xl`)
 * para que se lea de inmediato, a diferencia de la primera versión (`text-lg`,
 * del tamaño de un encabezado de panel).
 *
 * `contenido.secciones` es un array de Blocks (uno por sección del CMS,
 * mínimo 3 — ver `.claude/STRAPI.md` § Módulo: inicio); cada sección se
 * renderiza con su propia `ArticleBody` en vez de aplanarlas en un solo
 * bloque, para que el espaciado entre secciones sea consistente aunque una
 * sección traiga una lista y otra solo párrafos.
 *
 * En la home va en `variante="resumen"` (2026-12-09): título, la primera
 * sección y «Leer el texto completo», que lleva a `/contenido-semanal`. El
 * texto completo (todas las secciones y la imagen) ocupaba más de media
 * pantalla y dejaba un hueco de ~1.000px bajo la columna derecha; el día del
 * lanzamiento se lee, pero al tercer día era un muro que había que pasar para
 * llegar al resto. En `completo`, primero el texto y después la imagen.
 *
 * `<img>` plano (no `next/image`): `next.config.ts` no declara
 * `images.remotePatterns`, mismo criterio que `OverlayCard`/`JdhCard.Media`
 * para imágenes que vienen del CMS.
 *
 * Devuelve `null` si no hay contenido vigente (CMS sin sembrar o caído —
 * `queries.ts` degrada a `null` en vez de tumbar la home).
 */
export function ContenidoSemanal({
  contenido,
  variante = "completo",
}: {
  contenido: ContenidoSemanalData | null
  /**
   * `resumen` (la home): título y la primera sección, con un enlace al texto
   * completo. `completo` (`/contenido-semanal`): todas las secciones y la
   * imagen.
   */
  variante?: "resumen" | "completo"
}) {
  if (!contenido) return null

  const resumen = variante === "resumen"
  const Titulo = resumen ? "h2" : "h1"
  const secciones = resumen ? contenido.secciones.slice(0, 1) : contenido.secciones

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        {contenido.eyebrow ? (
          <p className="font-mono text-xs tracking-[0.08em] text-muted-foreground uppercase">
            {contenido.eyebrow}
          </p>
        ) : null}
        <Titulo className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
          {contenido.title}
        </Titulo>
      </div>

      <div className="space-y-6">
        {secciones.map((bloques, index) => (
          <ArticleBody key={index} blocks={bloques} size="compact" />
        ))}
      </div>

      {resumen ? (
        contenido.secciones.length > 1 || contenido.image ? (
          <Link
            href={"/contenido-semanal" as Route}
            // Borde en el gris de texto secundario: el `border-strong` del
            // variant es blanco al 8% en tema oscuro y el botón se leía como
            // texto suelto.
            className={cn(
              jdhButtonVariants({ variant: "secondary" }),
              "border-[var(--color-text-tertiary)]"
            )}
          >
            Leer el texto completo
          </Link>
        ) : null
      ) : contenido.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={contenido.image}
          alt=""
          className="aspect-video w-full rounded-[var(--jdh-radius-sm)] object-cover"
        />
      ) : null}
    </section>
  )
}
