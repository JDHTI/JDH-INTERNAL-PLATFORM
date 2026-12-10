/**
 * DATTA GO is the name of the workspace (`/workspace` and the area routes),
 * JDH's internal management system. The intranet presents it in the main nav
 * and on `/datta-go`, and the workspace guide explains it in detail; both read
 * their copy from here so they say the same thing.
 */
export const DATTA_GO = {
  name: "DATTA GO",
  /** One sentence: what it is. */
  description:
    "El sistema de gestión interno de JDH: la plataforma donde cada área trabaja con los datos de la empresa en un solo lugar.",
  /** Logos in `public/logos`: white for ink surfaces, black for paper. */
  logo: {
    onDark: "/logos/datta-go-white.svg",
    onLight: "/logos/datta-go.svg",
    /** The SVGs' viewBox (1269.92 × 380.98). */
    ratio: 1269.92 / 380.98,
  },
  /** Browser tab icon: the mark alone, navy, white on dark browser chrome. */
  icon: "/icons/datta-go-mark.svg",
} as const

/** What it does, in four parts. `key` lets each screen pick its own icon. */
export const DATTA_GO_PILLARS = [
  {
    key: "siesa",
    title: "Datos de SIESA",
    body: "Los maestros del ERP, como productos y vendedores, se leen del datawarehouse, que se alimenta de SIESA. Se consultan aquí, sin exportar archivos.",
  },
  {
    key: "fuente",
    title: "Una sola fuente",
    body: "Todas las áreas trabajan sobre los mismos datos: lo que una actualiza, las demás lo ven igual y al mismo tiempo.",
  },
  {
    key: "reporteria",
    title: "Reportería",
    body: "Tableros e indicadores sobre esos mismos datos. Hoy está el monitoreo del datawarehouse; los reportes de cada área se suman a medida que se construyen.",
  },
  {
    key: "automatizaciones",
    title: "Automatizaciones",
    body: "Tareas que corren solas, como la sincronización programada con el datawarehouse. Cada proceso repetitivo que se automatice queda aquí.",
  },
] as const

export type DattaGoPillarKey = (typeof DATTA_GO_PILLARS)[number]["key"]
