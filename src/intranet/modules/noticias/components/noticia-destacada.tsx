import { ArrowRight } from "lucide-react"
import Link from "next/link"

import { JdhCard } from "@/intranet/components/cards/jdh-card"
import { JdhButton } from "@/intranet/components/common/jdh-button"

import { formatNoticiaDate, zonaLabel } from "../noticias.config"
import type { Noticia } from "../types"

/**
 * Noticia destacada de la home (la "Fijada" en el CMS, ver
 * `getNoticiaDestacada`): el patrón "Hero (inverse)" del catálogo
 * de componentes (`marca/components/catalog/cards-section.tsx`, subsección
 * "Hero (inverse) — media al lado, a alto completo"): `JdhCard` con
 * `variant="inverse"` (fondo ink) + `mediaPosition="start"` (imagen a la
 * izquierda) + `size="lg"`. Se reutiliza tal cual el patrón, no una card
 * nueva.
 *
 * Ocupa su propia fila a ancho completo (no comparte grilla con ningún otro
 * bloque), así que la imagen se ensancha al 38% en `lg:` en vez del `w-52`
 * (208px) fijo del catálogo — a 1440px ese ancho fijo se vería como una
 * franja perdida junto a un cuerpo de texto de más de 1000px. Se pisa el
 * MISMO selector con variante (`group-data-[media-position=start]/card:w-*`)
 * que ya usa `CardMedia` en `jdh-card.tsx`, no un `w-*` plano — mismo patrón
 * ya documentado en `.claude/ARCHITECTURE.md` (2026-07-29) para ganarle a un
 * selector de variante por especificidad/orden en vez de por cascada simple.
 *
 * 2026-12-10, pedido del usuario: sin rótulo encima del título (el lugar
 * bajo «Todo lo que pasa en JDH» ya dice que es la destacada), la foto
 * limpia, sin chips encima (la sede y «Lectura obligatoria» pasan a la línea
 * de datos) y más grande: título y resumen un paso arriba, imagen al 45%, y
 * el alto lo fija `HomeView` para que la primera pantalla termine en ella.
 * El botón dice «comunicado» o «noticia» según el `tipo` de la entrada.
 *
 * Devuelve `null` si no hay entrada (CMS vacío o caído: `queries.ts`
 * degrada a `null` en vez de tumbar la página): al estar en su propia fila,
 * `null` simplemente no deja hueco ni fila vacía.
 */
export function NoticiaDestacada({
  noticia,
  className,
}: {
  noticia: Noticia | null
  className?: string
}) {
  if (!noticia) return null
  const esComunicado = noticia.tipo === "comunicado"

  return (
    <JdhCard
      variant="inverse"
      mediaPosition="start"
      size="lg"
      className={className}
    >
      <JdhCard.Media
        src={noticia.coverImage}
        alt=""
        className="hidden sm:block lg:group-data-[media-position=start]/card:w-[45%]"
      />
      <JdhCard.Body className="justify-center gap-3 lg:group-data-[size=lg]/card:px-10 lg:group-data-[size=lg]/card:py-6">
        {/* El tamaño va con el mismo selector de variante que usa
            `CardTitle` (`group-data-[size=lg]/card:text-xl`): un `text-*`
            plano pierde por especificidad. */}
        <JdhCard.Title
          as="h2"
          className="line-clamp-2 max-w-4xl font-bold group-data-[size=lg]/card:text-2xl sm:group-data-[size=lg]/card:text-3xl"
        >
          {noticia.title}
        </JdhCard.Title>
        <JdhCard.Description className="line-clamp-2 max-w-3xl text-base">
          {noticia.excerpt}
        </JdhCard.Description>
        <JdhCard.Meta>
          {[
            zonaLabel(noticia.zona),
            noticia.mandatory ? "Lectura obligatoria" : null,
            formatNoticiaDate(noticia.publishedAt, "long"),
            `${noticia.readingTimeMin} min de lectura`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </JdhCard.Meta>
        <JdhCard.Footer>
          <JdhButton asChild variant="primary-on-ink" size="sm">
            <Link href={`/noticias/${noticia.slug}`}>
              {esComunicado ? "Leer comunicado" : "Leer noticia"}
              <ArrowRight aria-hidden />
            </Link>
          </JdhButton>
        </JdhCard.Footer>
      </JdhCard.Body>
    </JdhCard>
  )
}
