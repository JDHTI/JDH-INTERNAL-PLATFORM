/**
 * DATTA GO is the name of the workspace (`/workspace` and the area routes),
 * JDH's internal management system. The intranet presents it in the main nav,
 * in «Explorar todo» and on `/datta-go`; all of them read their copy from here
 * so they say the same thing.
 */
export const DATTA_GO = {
  name: "DATTA GO",
  /** One sentence: what it is. */
  description:
    "El sistema de gestión interno de JDH: reúne en un solo lugar los aplicativos con los que trabajan las áreas, sobre los mismos datos.",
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

/**
 * Where it stands today: the two areas it started with. The module names are
 * the sidebar's (`areas.config.ts`); keep them in step when a module is
 * renamed or another area joins.
 */
export const DATTA_GO_SCOPE = [
  {
    key: "abastecimiento",
    area: "Abastecimiento",
    body: "Costos y alzas de proveedor, nivel de servicio de los proveedores, inventarios por C.O., órdenes de compra pendientes y compras ingresadas.",
  },
  {
    key: "comercial",
    area: "Comercial",
    body: "Cotizador, validador de pedidos, listas de precios, presupuesto comercial y mapa comercial.",
  },
] as const

/** What it is built on, in four parts. */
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
    body: "Tableros e indicadores sobre esos mismos datos, como el nivel de servicio o las ventas y márgenes. Cada área suma los suyos a medida que se construyen.",
  },
  {
    key: "automatizaciones",
    title: "Automatizaciones",
    body: "Tareas que corren solas, como la sincronización programada con el datawarehouse. Cada proceso repetitivo que se automatice queda aquí.",
  },
] as const
