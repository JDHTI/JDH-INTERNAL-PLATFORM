/**
 * The words of every filter in the general masters and in the products' views, one entry per
 * concept, so a concept reads the same wherever it filters. Its `label` sits above the control
 * and names what it filters; `all` is what the empty value reads as, short because the label
 * already says what. A new filter takes its words from here, or adds them here.
 */
export interface FilterText {
  /** Above the control: what it filters. */
  label: string;
  /** The empty value, which filters nothing. */
  all: string;
  /** Fixed values; the API-fed lists bring their own. */
  options?: readonly { readonly value: string; readonly label: string }[];
  /** The search box inside a long list. */
  search?: string;
  /** What the list says when the search matches nothing. */
  noMatch?: string;
  /** The button that empties the filter. */
  clear?: string;
}

export const FILTER_TEXTS = {
  /** `is_active` on every master. */
  state: {
    label: "Estado",
    all: "Todos",
    options: [
      { value: "true", label: "Activos" },
      { value: "false", label: "Inactivos" },
    ],
  },
  /** Products with their channel margins set or not. */
  margin: {
    label: "Margen",
    all: "Todos",
    options: [
      { value: "true", label: "Con margen" },
      { value: "false", label: "Sin margen" },
    ],
  },
  /** Liquors and wine: Nacional or Costa above 0. */
  consumptionTax: {
    label: "Impuesto al consumo",
    all: "Todos",
    options: [
      { value: "true", label: "Con impuesto" },
      { value: "false", label: "Sin impuesto" },
    ],
  },
  /** The commercial supplier, by its code. */
  supplier: {
    label: "Proveedor",
    all: "Todos",
    search: "Buscar proveedor",
    noMatch: "Ningún proveedor con ese nombre o código.",
    clear: "Quitar el proveedor",
  },
  category: {
    label: "Categoría",
    all: "Todas",
    search: "Buscar categoría",
    noMatch: "Ninguna categoría con ese nombre.",
    clear: "Quitar la categoría",
  },
  /** The customer's channel. */
  channel: {
    label: "Canal",
    all: "Todos",
    search: "Buscar canal",
    noMatch: "Ningún canal con ese nombre.",
  },
  /** The C.O. that bills the customer. */
  billingCenter: {
    label: "C.O. de facturación",
    all: "Todos",
    search: "Buscar C.O.",
    noMatch: "Ningún C.O. con ese código o nombre.",
  },
  /** The C.O. a reference is active in, in the increase views. */
  center: {
    label: "C.O.",
    all: "Todos",
    noMatch: "Ningún C.O. con ese código o nombre.",
    clear: "Quitar el C.O.",
  },
  installation: {
    label: "Instalación",
    all: "Todas",
    noMatch: "Ninguna instalación con ese nombre.",
    clear: "Quitar la instalación",
  },
  /** When the increase took effect. */
  increaseMonth: {
    label: "Mes del incremento",
    all: "Todos",
    noMatch: "Ningún mes con ese nombre.",
    clear: "Quitar el mes",
  },
  /** The analysis' own days, instead of a period chip. */
  dateRange: {
    label: "Rango de fechas",
    all: "Elige las fechas",
  },
} as const satisfies Record<string, FilterText>;

/** The general search box and the customers' salesperson box. */
export const SEARCH_TEXTS = {
  general: { label: "Buscar" },
  salesperson: { label: "Vendedor", placeholder: "Nombre del vendedor" },
} as const;

/** While a list loads, and when the DWH did not answer. */
export const FILTER_LOADING = "Cargando…";
export const FILTER_UNAVAILABLE = "No disponible";

/** In the analysis an empty month is not «every month»: the period chips rule. */
export const ANALYSIS_MONTH_EMPTY = "Elige un mes";

const numberFormat = new Intl.NumberFormat("es-CO");

/** A supplier in any list: "NOMBRE · código", or the code alone when it has no name. */
export const supplierOptionLabel = (code: string, name: string | null | undefined) => (name ? `${name} · ${code}` : code);

/** A C.O. in any list: "003 · CENTRO", or the code alone. */
export const centerOptionLabel = (code: string, name: string | null | undefined) => (name ? `${code} · ${name}` : code);

/** A month of increases: "Diciembre de 2026 · 12 referencias". `month` is already in words. */
export const monthOptionLabel = (month: string, references: number) =>
  `${month.charAt(0).toUpperCase()}${month.slice(1)} · ${numberFormat.format(references)} ${references === 1 ? "referencia" : "referencias"}`;
