import { strapiMediaUrl } from "@/intranet/lib/strapi"
import type { StrapiEntity, StrapiMedia } from "@/intranet/lib/strapi"

import type { Quinquenio } from "../types"

/**
 * Entidad `quinquenio` cruda de Strapi (forma plana v5). Mismo patrón que
 * `contenido-semanal.mapper.ts`: la interfaz cruda vive junto al mapper, no
 * en `types.ts`.
 */
export interface StrapiQuinquenio extends StrapiEntity {
  nombre: string
  anios: number
  foto: StrapiMedia | null
}

/**
 * `foto` queda en `""` si `strapiMediaUrl` no resuelve nada (media borrada
 * del CMS pero la entrada sigue publicada): `getQuinquenios` filtra esas
 * entradas.
 */
export function mapQuinquenio(entity: StrapiQuinquenio): Quinquenio {
  return {
    id: entity.documentId,
    nombre: entity.nombre,
    anios: entity.anios,
    foto: strapiMediaUrl(entity.foto, "medium") ?? "",
  }
}
