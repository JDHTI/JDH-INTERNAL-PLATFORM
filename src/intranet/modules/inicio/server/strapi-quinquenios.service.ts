import "server-only"

import { strapiFindMany } from "@/intranet/lib/strapi"
import type { StrapiListResponse } from "@/intranet/lib/strapi"

import type { StrapiQuinquenio } from "./quinquenio.mapper"

/**
 * SEAM STRAPI — acceso a datos server-only del carrusel de "quinquenios" de
 * la home. Mismo patrón que `strapi-contenido-semanal.service.ts`: constantes
 * de colección/orden/tag a nivel de módulo, y la función devuelve la
 * respuesta CRUDA de Strapi, sin mapear — el mapeo a dominio vive en
 * `queries.ts`.
 */
const COLLECTION = "quinquenios" // pluralName del content-type
const CACHE_TAG = "quinquenios"

/**
 * Los últimos subidos primero (`createdAt:desc`, 2026-12-10): con el límite
 * de la home (`QUINQUENIOS_LIMIT`), el carrusel muestra siempre los más
 * recientes y los viejos salen solos, sin borrarlos del CMS.
 */
export function findQuinquenios(
  limit: number
): Promise<StrapiListResponse<StrapiQuinquenio>> {
  return strapiFindMany<StrapiQuinquenio>(
    COLLECTION,
    {
      sort: ["createdAt:desc"],
      pagination: { pageSize: limit },
      // La media NO llega por defecto en Strapi 5: `foto` necesita populate explícito.
      populate: ["foto"],
    },
    { tags: [CACHE_TAG] }
  )
}
