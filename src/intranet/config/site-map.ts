import type { ModuleDefinition } from "@/intranet/lib/modules"
import type { NavLink } from "@/intranet/lib/navigation"
import { SIG_MODULOS, sigModuloHref } from "@/intranet/modules/sig"

/**
 * Pages inside a module that people look for by name but that the module
 * manifest does not list (its `nav.children` only covers what the main-nav
 * panel shows). The header search and the «Explorar todo» map both read them
 * through `subpaginasDe`, so a page added here shows up in both.
 *
 * Only pages that exist and have content: the profile's contact, schedules
 * and notifications pages are still «en preparación», so they stay out.
 */
const SUBPAGINAS: Record<string, NavLink[]> = {
  directorio: [{ label: "Cumpleaños", href: "/directorio/cumpleanos" }],
  sig: [
    ...SIG_MODULOS.map((modulo) => ({
      label: modulo.title,
      href: sigModuloHref(modulo.slug),
    })),
    { label: "Control documental", href: "/sig/control-documental" },
  ],
}

/** A module's sub-pages: its nav children (minus its own landing) plus the ones above. */
export function subpaginasDe(mod: ModuleDefinition): NavLink[] {
  const hijos = (mod.nav?.children ?? []).filter((child) => child.href !== mod.href)
  return [...hijos, ...(SUBPAGINAS[mod.id] ?? [])]
}

/** The name a module goes by in menus: its nav label, else its title. */
export function nombreDe(mod: ModuleDefinition): string {
  return mod.nav?.label ?? mod.title
}
