import type { Segment } from "@/features/inventory/types/inventory.types";
import type { SortOrder } from "@/shared/components/sort-header";
import type { Decimal } from "@/shared/lib/format";

export type { SortOrder };

export type Grain = "dia" | "mes" | "anio";
export type SalesBy = "co" | "bodega" | "categoria" | "subcategoria" | "linea" | "fabricante" | "proveedor" | "canal" | "referencia";
export type SalesSort = "sales" | "cost" | "margin" | "margin_pct" | "qty" | "key";
export type Discounts = "excluir" | "incluir";

/** Empty strings are «every value»; an empty C.O. is «Nacional». */
export interface SalesFilters {
  /** A whole year, or one month of it (the current one ends today). */
  year: number;
  month: number | null;
  co: string;
  /** Whole warehouse segments; with neither these nor `warehouses`, every warehouse. */
  segments: Segment[];
  warehouses: string[];
  category: string;
  subcategory: string;
  line: string;
  manufacturer: string;
  supplier: string;
  channel: string;
  /** One SKU, exactly; only a table row sets it. */
  reference: string;
  /** The commercial discounts (NC530535): out by default, the net sale. */
  discounts: Discounts;
}

/** Before VAT. `margin_pct` is a fraction of the sale, null without sale. */
export interface SalesTotals {
  sales: Decimal;
  cost: Decimal;
  margin: Decimal;
  margin_pct: Decimal | null;
  qty: Decimal;
  lines: number;
}

export interface SalesPeriod extends SalesTotals {
  /** «2026-04-03», «2026-04» or «2026». */
  period: string;
}

export interface SalesSummary {
  /** The days the year or month read. */
  filters: { since: string; until: string };
  /** Chosen by the API: by day for one month, by month for a year. */
  grain: Grain;
  totals: SalesTotals;
  periods: SalesPeriod[];
  /** The day of the last copy. */
  copied_until: string | null;
  /** First days of the months of the range not copied yet. */
  missing_months: string[];
}

/** A row of the breakdown; `key` null is a row without a value («Sin categoría»). */
export interface SalesGroup extends SalesTotals {
  key: string | null;
  name: string | null;
  /** A warehouse's C.O. and segment. */
  co: string | null;
  segment: Segment | null;
  /** Part of the sale of the filters, 0 to 1. */
  share: Decimal | null;
}

export interface SalesBreakdown {
  by: SalesBy;
  rows: SalesGroup[];
  count: number;
  total: SalesTotals;
  page: number;
  size: number;
}

export interface BreakdownParams {
  by: SalesBy;
  sort: SalesSort;
  order: SortOrder;
  page: number;
  size: number;
}
