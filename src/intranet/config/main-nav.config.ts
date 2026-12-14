import { Workflow } from "lucide-react"

import type { MainNavItem } from "@/intranet/lib/navigation"
import { DATTA_GO } from "@/shared/config/datta-go"

/**
 * Non-module entries for the horizontal main navigation. Real modules come
 * from the registry (`src/config/modules.ts`); this array is for entries
 * that are NOT an employee-facing module.
 *
 * "Solicitud de vacaciones" used to live here as a disabled placeholder
 * entry. It's now the real `vacaciones` module (`src/modules/vacaciones/`,
 * `order: 65`), so it moved to the registry — this array is empty until the
 * next non-module entry is needed.
 *
 * "Sistemas corporativos" and "Administración" were removed from this bar:
 * the bar is a curated set of quick-access items, not a listing of every
 * module/surface — admin is reached directly, not from here.
 *
 * DATTA GO (2026-12-10) is the workspace, not an intranet module. It shows
 * as its logo, in line right after Marca e identidad (order 60), and opens a
 * panel with the logo, what it is, and the two ways in (the `/datta-go`
 * page and the workspace itself).
 *
 * Merged with the registry by `resolveMainNav` inside the client `MainNav`.
 * Icons live here (functions) and are only ever consumed client-side.
 */
export const mainNavExtras: MainNavItem[] = [
  {
    id: "datta-go",
    label: DATTA_GO.name,
    href: "/datta-go",
    icon: Workflow,
    order: 65,
    logo: { src: DATTA_GO.logo.onDark, width: 67, height: 20 },
    panel: {
      title: DATTA_GO.name,
      description: DATTA_GO.description,
      logo: { src: DATTA_GO.logo.onDark, width: 133, height: 40 },
    },
    children: [
      {
        label: "Qué es DATTA GO",
        href: "/datta-go",
        description: "Qué reúne hoy, hacia dónde va y cómo se entra.",
      },
      {
        label: "Entrar a mi área",
        href: "/workspace",
        description: "Abre tu área predeterminada; desde ahí cambias a las demás.",
      },
    ],
  },
]
