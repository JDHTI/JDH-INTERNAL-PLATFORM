import type { BudgetBoard, BudgetPermissions, Period } from "@/features/commercial-budget/types/commercial-budget.types";
import type { Decimal } from "@/shared/lib/format";

/** GET /sales-tracking/permissions: open; the reps each person sees are the budget's scope. */
export type TrackingPermissions = Pick<BudgetPermissions, "can_read" | "scope">;

/** A field to group or filter by. `group`: Venta, Cliente, Vendedor, Proveedor or Producto. */
export interface TrackingField {
  key: string;
  label: string;
  group: string;
}

/**
 * The filtered reps against their budget, as the budget's totals. Only the filters of rep, team
 * and regional narrow it: the budget is by rep.
 */
export interface TrackingSummary extends Pick<BudgetBoard, "period" | "window" | "totals" | "options" | "sales_loaded_at" | "missing_months"> {
  /** Closed before the module existed: the comparisons go by today's assignment of customers. */
  comparisons_today: boolean;
}

/** The figures of a row. Fractions: 0.18 is 18 %. Margins are not recomposed. */
export interface Measures {
  net: Decimal;
  last_year_net: Decimal;
  /** Null without a sale last year. */
  variation: Decimal | null;
  margin: Decimal | null;
  last_year_margin: Decimal | null;
  /** The three months before ÷ the ones the row sold (`average_months`). */
  average_net: Decimal;
  average_months: number;
  quantity: Decimal;
  last_year_quantity: Decimal;
  /** With a positive net sale: distinct references, customer branches and suppliers. */
  references: number;
  last_year_references: number;
  customers: number;
  last_year_customers: number;
  suppliers: number;
  last_year_suppliers: number;
}

export interface LevelRow extends Measures {
  /** Goes back in `path` or in a filter. Blank is «(sin dato)», a value like any other. */
  value: string;
  label: string;
}

export type ApiSort =
  | "net"
  | "last_year_net"
  | "variation"
  | "margin"
  | "last_year_margin"
  | "average_net"
  | "quantity"
  | "references"
  | "customers"
  | "suppliers"
  | "label";

/** The field filters of a view: field → values. */
export type TrackingFilters = Record<string, string[]>;

export interface LevelRequest {
  levels: string[];
  /** The values opened above: [] reads the first level, one value the second. */
  path: string[];
  filters: { field: string; values: string[] }[];
  sort: ApiSort;
  descending: boolean;
  limit: number;
  offset: number;
}

export interface LevelPage {
  level: string | null;
  items: LevelRow[];
  has_more: boolean;
  /** Everything the filters leave; only on the first page of the first level. */
  total: Measures | null;
  /** Months whose detail is not copied yet: their figures are missing, not zero. */
  missing_months: Period[];
  comparisons_today: boolean;
}

export interface OptionsRequest {
  field: string;
  q?: string;
  filters: { field: string; values: string[] }[];
  limit: number;
}

export interface FieldValue {
  value: string;
  label: string;
  /** Its sale in the month; the options come with the largest first. */
  net: Decimal;
}
