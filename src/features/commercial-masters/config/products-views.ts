import type { PageView } from "@/shared/components/page-header";

/** The views of the products page, by their `?vista=` value; the master has none. */
export type ProductsView = "maestro" | "cambios" | "alzas" | "analisis" | "lotes";

/**
 * The permission each view beyond the catalog needs (API #165, 2026-12-04). The catalog comes
 * with the master. The increase history, its analysis and its loads carry the costs, so the API
 * never grants them in Comercial (2026-12-15); Comercial gets «Cambios de precio» instead: the
 * optimal price of each list, no cost.
 */
export const PRODUCTS_VIEW_PERMISSIONS: Record<Exclude<ProductsView, "maestro">, string> = {
  cambios: "productos-cambios-precio",
  alzas: "productos-alzas",
  analisis: "productos-analisis-alzas",
  lotes: "productos-lotes-alzas",
};

/** The products master's margins and liquor tax (the catalog's columns and its detail). */
export const PRODUCTS_MARGINS_PERMISSION = "productos-margenes";

/** `?vista=` as the page reads it; anything else is the master. */
export function productsView(value: string | undefined): ProductsView {
  return value === "cambios" || value === "alzas" || value === "analisis" || value === "lotes" ? value : "maestro";
}

/** Whether the person may open the view; the catalog always. */
export function canOpenProductsView(view: ProductsView, permissions: ReadonlySet<string>): boolean {
  return view === "maestro" || permissions.has(PRODUCTS_VIEW_PERMISSIONS[view]);
}

/** What the increase history, its analysis and its loads show; also under Costos > Acumulado de alzas. */
export const INCREASE_VIEW_DESCRIPTIONS = {
  history: "Alzas aprobadas a los proveedores y si ya están en SIESA.",
  analysis: "Cuánto subió cada referencia en el periodo, cada cuánto sube y cómo terminó su último cambio.",
  loads: "Lotes que llevan las alzas pendientes a SIESA: sus archivos, y confirmar o anular el cargue.",
} as const;

/**
 * The products master and the views the person may open, for the page header: the catalog
 * with the master, and the increase history, its analysis and its loads each by its own
 * permission (API #165). Editing still asks for more (managing the masters).
 */
export function productsViews(path: string, masterDescription: string, permissions: ReadonlySet<string>): PageView[] {
  const views: (PageView & { key: ProductsView })[] = [
    { key: "maestro", label: "Maestro de productos", href: path, description: masterDescription },
    {
      key: "cambios",
      label: "Cambios de precio",
      href: `${path}?vista=cambios`,
      description:
        "Los cambios de costo de cada referencia y el precio óptimo sugerido que dejan en Food Service, Mayoristas y Masivo Food, sin IVA.",
    },
    {
      key: "alzas",
      label: "Histórico de alzas",
      href: `${path}?vista=alzas`,
      description: INCREASE_VIEW_DESCRIPTIONS.history,
    },
    {
      key: "analisis",
      label: "Análisis de alzas",
      href: `${path}?vista=analisis`,
      description: INCREASE_VIEW_DESCRIPTIONS.analysis,
    },
    {
      key: "lotes",
      label: "Lotes de cargue",
      href: `${path}?vista=lotes`,
      description: INCREASE_VIEW_DESCRIPTIONS.loads,
    },
  ];
  return views.filter((view) => canOpenProductsView(view.key, permissions));
}
