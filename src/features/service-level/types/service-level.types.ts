import type { SortOrder } from "@/shared/components/sort-header";
import type { Decimal } from "@/shared/lib/format";

export type { SortOrder };

/** The two views, by their API permission key. */
export type ServiceLevelModuleKey = "pendientes-pedidos" | "nivel-servicio";

export interface ServiceLevelPermissions {
  modules: Record<ServiceLevelModuleKey, { can_read: boolean; can_manage: boolean }>;
  /** Gives reasons to lines, keeps the reasons' catalog and recalculates the ABCD. */
  can_manage: boolean;
}

export interface ServiceLevelReason {
  id: string;
  code: string;
  name: string;
  responsible: string;
  is_active: boolean;
  sort_order: number;
}

/** Green above `green_above`, amber from `amber_from`, red below. Fractions. */
export interface Bands {
  green_above: Decimal;
  amber_from: Decimal;
}

/** Sums and service levels; the levels are fractions (0.995 is 99,5 %), null when nothing was asked. */
export interface Kpis {
  orders: number;
  orders_pending: number;
  lines: number;
  lines_pending: number;
  qty: Decimal;
  qty_pending: Decimal;
  value: Decimal;
  value_served: Decimal;
  value_pending: Decimal;
  ns_orders: Decimal | null;
  ns_lines: Decimal | null;
  ns_qty: Decimal | null;
  ns_value: Decimal | null;
  ns_total: Decimal | null;
}

export type AbcdClass = "A" | "B" | "C" | "D";

/** MTS: kept in stock in the C.O. (sold in 3 or 4 of the last 4 closed months); MTO: bought to order. */
export type SupplyType = "MTS" | "MTO";

export interface ServiceLevelLine {
  line_key: string;
  order_key: string;
  document: string | null;
  co: string | null;
  co_name: string | null;
  order_date: string;
  /** The day SIESA closed the order as fulfilled: what the period counts by. */
  fulfilled_on: string;
  /** The order's last change in SIESA. */
  updated_at: string | null;
  warehouse_code: string | null;
  warehouse_name: string | null;
  sku: string;
  description: string | null;
  supplier_code: string | null;
  supplier_name: string | null;
  customer_key: string | null;
  customer_nit: string | null;
  customer_name: string | null;
  customer_branch: string | null;
  seller_key: string | null;
  seller_name: string | null;
  qty_ordered: Decimal;
  qty_dispatched: Decimal;
  qty_pending: Decimal;
  value_ordered: Decimal;
  value_pending: Decimal;
  is_pending: boolean;
  reason: { id: string; name: string; responsible: string } | null;
  note: string | null;
  /** A person, or «Automático: …» for a reason a rule gave. */
  reason_by: string | null;
  reason_at: string | null;
  /** A rule gave the reason and recomputes it daily; a person's reason replaces it for good. */
  reason_automatic: boolean;
  /** Never null: an item the last ranking did not reach is D. */
  product_class: AbcdClass;
  customer_class: AbcdClass;
  /** The product in the line's C.O.; null only before the first classification. */
  supply_type: SupplyType | null;
}

export interface LinesPage {
  items: ServiceLevelLine[];
  total: number;
  page: number;
  size: number;
  since: string;
  until: string;
  /** The KPIs of every line of the filter, not only the page. */
  kpis: Kpis;
  bands: Bands;
  /** When the job last copied the lines from the DWH; null before the first copy. */
  as_of: string | null;
}

/** `date` is the fulfilled day; `order_date` the order's own. */
export type LineSort = "date" | "order_date" | "document" | "co" | "sku" | "supplier" | "customer" | "seller" | "qty_pending" | "value_pending" | "value";

/** The filters every read takes. Empty strings are «every value»; empty dates are the current month. */
export interface ServiceLevelFilters {
  since: string;
  until: string;
  co: string;
  warehouse: string;
  supplier: string;
  seller: string;
  customer: string;
  q: string;
  /** A reason id, or «none» for the lines without one. */
  reason: string;
  responsible: string;
  product_class: AbcdClass | "";
  customer_class: AbcdClass | "";
  supply_type: SupplyType | "";
  /** One exact reference, set from the product rows of the breakdowns. */
  sku: string;
}

export interface LineParams extends ServiceLevelFilters {
  pending: boolean;
  sort: LineSort;
  order: SortOrder;
  page: number;
  size: number;
}

/** The lines that share a key. `ns_value` = served / asked; `pending_pct` = 1 − it. */
export interface Group {
  key: string | null;
  name: string | null;
  /** The product of a reason × product row. */
  detail_key: string | null;
  detail_name: string | null;
  orders: number;
  orders_pending: number;
  lines: number;
  lines_pending: number;
  qty: Decimal;
  qty_pending: Decimal;
  value: Decimal;
  value_served: Decimal;
  value_pending: Decimal;
  ns_value: Decimal | null;
  pending_pct: Decimal | null;
}

export interface ClassRun {
  id: string;
  period_from: string;
  period_to: string;
  computed_at: string;
  /** Null: the daily job. */
  computed_by: string | null;
  /** «producto» or «cliente» → class → items. */
  counts: Record<string, Record<string, number>>;
}

export interface Dashboard {
  since: string;
  until: string;
  kpis: Kpis;
  bands: Bands;
  by_co: { co: string | null; name: string | null; kpis: Kpis }[];
  daily: { day: string; kpis: Kpis }[];
  /** The pending value by responsible; lines with nothing pending are out. */
  by_responsible: Group[];
  as_of: string | null;
  classes: ClassRun | null;
}

export type Dimension =
  | "co"
  | "warehouse"
  | "supplier"
  | "seller"
  | "customer"
  | "responsible"
  | "reason"
  | "product"
  | "reason_item"
  | "product_class"
  | "customer_class";

export type GroupSort = "value" | "value_pending" | "qty_pending" | "ns_value" | "name" | "key";

export interface BreakdownParams extends ServiceLevelFilters {
  dimension: Dimension;
  sort: GroupSort;
  order: SortOrder;
  page: number;
  size: number;
}

export interface BreakdownPage {
  dimension: Dimension;
  items: Group[];
  total: number;
  page: number;
  size: number;
}

export type ParetoKind = "producto" | "cliente";

/** The Pareto curve of the filter's requested value, and its items by class. */
export interface Pareto {
  kind: ParetoKind;
  items: number;
  /** From (0, 0) to (1, 1): `items` of the items ask for `value` of the value. */
  points: { items: Decimal; value: Decimal }[];
  /** Always A, B, C and D; `share` is the fraction of the filter's value, null without value. */
  classes: { klass: AbcdClass; items: number; value: Decimal; share: Decimal | null }[];
  run: ClassRun | null;
}

export interface UploadIssue {
  row: number | null;
  document: string | null;
  sku: string | null;
  co: string | null;
  reason: string | null;
  problem: string;
}

/** What a reasons workbook upload did, or would do when simulated. */
export interface UploadReport {
  rows: number;
  with_reason: number;
  /** Lines that take the reason. */
  assigned: number;
  /** Lines that already had it. */
  unchanged: number;
  /** Lines with another reason, kept. */
  kept: number;
  not_found: number;
  not_pending: number;
  unknown_reason: number;
  conflicts: number;
  invalid: number;
  /** "YYYY-MM" → rows of the workbook and how many matched a line. */
  months: Record<string, { rows: number; matched: number }>;
  /** Months the platform has not copied from the DWH yet. */
  months_not_copied: string[];
  /** Up to 300. */
  issues: UploadIssue[];
  issues_total: number;
}

export type ReportStatus = "procesando" | "terminado" | "fallido";

/** An Excel report of the lines, written in the background and kept 7 days. */
export interface LinesReport {
  id: string;
  since: string;
  until: string;
  filters: Record<string, unknown>;
  status: ReportStatus;
  file_name: string | null;
  lines: number | null;
  size_bytes: number | null;
  error: string | null;
  requested_by: string;
  created_at: string;
  finished_at: string | null;
}

export type UploadStatus ="procesando" | "terminada" | "fallida";

export interface ReasonUpload {
  id: string;
  filename: string;
  size_bytes: number;
  apply: boolean;
  overwrite: boolean;
  status: UploadStatus;
  report: UploadReport | null;
  error: string | null;
  uploaded_by: string;
  created_at: string;
  finished_at: string | null;
}

export interface ClassStatus {
  /** The closed months the next calculation reads. */
  window_from: string;
  window_to: string;
  cuts: { a: Decimal; b: Decimal; c: Decimal };
  run: ClassRun | null;
}

export interface Choice {
  code: string;
  name: string;
}

export interface ServiceLevelOptions {
  cos: Choice[];
  warehouses: Choice[];
  suppliers: Choice[];
  sellers: Choice[];
  responsibles: string[];
}
