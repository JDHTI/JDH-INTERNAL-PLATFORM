import type { HeaderFilterMode, HeaderFilterTexts } from "@/shared/components/header-filter";

import type { CommercialMasterKey } from "../types/commercial-master.types";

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

/** The general search box of the products' views; the masters' boxes are in `MASTER_TEXTS`. */
export const SEARCH_TEXTS = {
  general: { label: "Buscar", clear: "Borrar la búsqueda" },
} as const;

/**
 * Per master: its row in singular, for the empty state, and its search box. The box says what
 * it really searches.
 */
export const MASTER_TEXTS = {
  productos: {
    noun: "producto",
    // Only the SKU: the description and the barcode have their own column headers.
    search: { label: "Referencia", placeholder: "SKU completo o su comienzo" },
  },
  clientes: {
    noun: "cliente",
    // Only the NIT: the names and the salesperson have their own column headers.
    search: { label: "NIT", placeholder: "NIT o su comienzo, sin dígito de verificación" },
  },
  "proveedores-comerciales": {
    noun: "proveedor comercial",
    // Only the code: the name and the NITs have their own column headers.
    search: { label: "Código", placeholder: "Código o su comienzo" },
  },
  "proveedores-legales": {
    noun: "proveedor legal",
    // Only the NIT: the legal name has its own column header.
    search: { label: "NIT", placeholder: "NIT o su comienzo, sin dígito de verificación" },
  },
} as const satisfies Record<CommercialMasterKey, { noun: string; search: { label: string; placeholder: string } }>;

/** The filterable column headers (`HeaderFilter`). */
export const HEADER_FILTER_TEXTS: HeaderFilterTexts = {
  modes: { prefix: "empieza por", words: "contiene" },
  filterBy: (label) => `Filtrar por ${label}`,
  field: (label, mode) => `Filtrar por ${label}, ${mode}`,
  clear: (label) => `Quitar el filtro de ${label}`,
};

/** A column's name inside a sentence: «razón social», but «SKU» and «NIT» stay as they are. */
const inSentence = (label: string) => {
  const first = label.split(" ")[0];
  return first === first.toUpperCase() ? label : label.charAt(0).toLowerCase() + label.slice(1);
};

/** One header filter in the empty state: «SKU que empiece por 1234», «razón social que contenga «diana»». */
export const headerFilterPhrase = (label: string, mode: HeaderFilterMode, value: string) =>
  mode === "prefix" ? `${inSentence(label)} que empiece por ${value}` : `${inSentence(label)} que contenga «${value}»`;

const listFormat = new Intl.ListFormat("es-CO", { type: "conjunction" });

/** The empty state when the filters leave nothing. `noun` is the master's row in singular. */
export const EMPTY_TEXTS = {
  /** «Ningún producto con SKU que empiece por 1234»; several read «a, b y c». */
  byColumns: (noun: string, phrases: string[]) => `Ningún ${noun} con ${listFormat.format(phrases)}`,
  byFilters: "Ningún registro coincide con los filtros",
  hint: "Prueba con otro texto o quita algún filtro.",
  clearAll: "Limpiar filtros",
};

/** The total under the table, also announced when a query ends: «1.234 registros». */
export const resultCount = (total: number) => `${numberFormat.format(total)} ${total === 1 ? "registro" : "registros"}`;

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
