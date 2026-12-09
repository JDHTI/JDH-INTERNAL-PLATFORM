/**
 * A group of the «Explorar todo» map: a title and the modules it lists, by
 * registry id. Each module shows with its sub-pages under it
 * (`subpaginasDe`, `site-map.ts`).
 */
export interface MegaMenuGroup {
  id: string
  title: string
  moduleIds: string[]
}

/**
 * «Explorar todo» is the full map of the intranet (decided 2026-12-09): every
 * module the person can open, each with its sub-pages, which the main nav
 * does not show (the SIG modules, Cumpleaños, the design system pages), plus
 * what has no place in the nav (Mi perfil, Ayuda y soporte). The nav is for
 * going somewhere fast; this is for seeing everything there is. On mobile it
 * is also the only full menu.
 *
 * Every registered module must sit in one group, or it would be missing
 * from the map. The groups follow what each module is for.
 */
export const megaMenuGroups: MegaMenuGroup[] = [
  { id: "comunicacion", title: "Comunicación", moduleIds: ["noticias"] },
  { id: "gestion", title: "Gestión", moduleIds: ["sig"] },
  {
    id: "personas",
    title: "Personas",
    moduleIds: ["directorio", "organigrama", "induccion"],
  },
  {
    id: "herramientas",
    title: "Herramientas",
    moduleIds: ["autogestion", "catalogo", "marca"],
  },
  { id: "cuenta", title: "Tu cuenta", moduleIds: ["perfil", "ayuda"] },
]
