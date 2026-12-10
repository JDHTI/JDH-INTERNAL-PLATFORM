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
 * Más años primero (`anios:desc`), y entre quienes cumplen los mismos, la
 * entrada más reciente primero (`createdAt:desc`) en vez de un orden
 * arbitrario de base de datos.
 */
export function findQuinquenios(
  limit: number
): Promise<StrapiListResponse<StrapiQuinquenio>> {
  return strapiFindMany<StrapiQuinquenio>(
    COLLECTION,
    {
      sort: ["anios:desc", "createdAt:desc"],
      pagination: { pageSize: limit },
      // La media NO llega por defecto en Strapi 5: `foto` necesita populate explícito.
      populate: ["foto"],
    },
    { tags: [CACHE_TAG] }
  )
}
