import type { SortOrder } from "@/shared/components/sort-header";
import type { Decimal } from "@/shared/lib/format";

export type { SortOrder };

/** The two views, by their API permission key. */
export type SupplierLevelModuleKey = "nivel-servicio-proveedores" | "novedades-entrega-proveedores";

export interface SupplierLevelPermissions {
  modules: Record<SupplierLevelModuleKey, { can_read: boolean; can_manage: boolean }>;
  /** Line reasons, observations, original orders, the catalog and the delivery times. */
  can_manage: boolean;
  /** A reason of delay for whole orders. */
  can_manage_novelties: boolean;
}

/** `incumplimiento` is for late lines; `faltante` for lines with quantity pending. */
export type ReasonKind = "incumplimiento" | "faltante";

export interface SupplierReason {
  id: string;
  kind: ReasonKind;
  code: string;
  name: string;
  responsible: string;
  is_active: boolean;
  sort_order: number;
}

export interface ReasonBrief {
  id: string;
  name: string;
  responsible: string;
}

/** The three cards. Ratios are fractions, null without lines or value. */
export interface SupplierKpis {
  lines: number;
  on_time: number;
  late: number;
  no_entry: number;
  no_lead_time: number;
  lines_ratio: Decimal | null;
  lines_pending: number;
  late_without_reason: number;
  pending_without_reason: number;
  value: Decimal;
  value_pending: Decimal;
  value_received: Decimal;
  value_ratio: Decimal | null;
  dates_automatic: number;
  dates_manual: number;
  dates_to_review: number;
}

export type LineStatus = "cumplida" | "incumplida" | "sin_entrada" | "sin_tiempo";
export type DateSource = "pedido" | "automatica" | "manual" | "por_revisar";

export interface SupplierLine {
  line_key: string;
  co: string;
  document: string;
  order_date: string;
  /** «Fecha orden original»: the date that counts. */
  effective_date: string;
  date_source: DateSource;
  original_document: string | null;
  /** The order's «Docto. referencia» in SIESA. */
  reference: string | null;
  fulfilled_at: string | null;
  fulfilled_on: string;
  expected_on: string | null;
  first_entry_on: string | null;
  last_entry_on: string | null;
  entry_documents: string | null;
  deadline: string | null;
  lead_days: number | null;
  delivery_type: string | null;
  status: LineStatus;
  days_late: number | null;
  warehouse: string | null;
  sku: string;
  description: string | null;
  supplier_label: string | null;
  supplier_nit: string | null;
  supplier_name: string | null;
  qty_ordered: Decimal;
  qty_received: Decimal;
  qty_pending: Decimal;
  unit_price: Decimal;
  value_ordered: Decimal;
  value_pending: Decimal;
  is_pending: boolean;
  delay_reason: ReasonBrief | null;
  delay_by: string | null;
  delay_at: string | null;
  shortage_reason: ReasonBrief | null;
  shortage_by: string | null;
  shortage_at: string | null;
  note: string | null;
  note_by: string | null;
  note_at: string | null;
}

export interface SupplierLinesPage {
  items: SupplierLine[];
  total: number;
  page: number;
  size: number;
  since: string;
  until: string;
  kpis: SupplierKpis;
  as_of: string | null;
}

export type LineSort =
  | "fulfilled"
  | "order_date"
  | "effective_date"
  | "entry_date"
  | "document"
  | "co"
  | "supplier"
  | "sku"
  | "reference"
  | "qty_pending"
  | "value_pending"
  | "value"
  | "days_late";

/** Empty strings are «every value»; empty dates are the current month. */
export interface LineFilters {
  since: string;
  until: string;
  co: string;
  /** The order's supplier NIT. */
  supplier: string;
  /** One order, exactly. */
  document: string;
  q: string;
  status: LineStatus | "";
  /** A reason id, or «none» for the lines it applies to without one. */
  delay_reason: string;
  shortage_reason: string;
  dates_to_review: boolean;
}

export interface LineParams extends LineFilters {
  sort: LineSort;
  order: SortOrder;
  page: number;
  size: number;
}

export interface OriginalOrderResult {
  co: string;
  document: string;
  correction: { original_co: string; original_document: string; original_date: string; corrected_by: string; corrected_at: string } | null;
  items: SupplierLine[];
}

export interface SupplierOrder {
  co: string;
  document: string;
  supplier_nit: string | null;
  supplier_label: string | null;
  supplier_name: string | null;
  order_date: string;
  effective_date: string;
  lines: number;
  late_lines: number;
  late_without_reason: number;
  value: Decimal;
  late_value: Decimal;
  first_entry_on: string | null;
  last_entry_on: string | null;
  /** When every late line has the same one. */
  reason: ReasonBrief | null;
  mixed_reasons: boolean;
}

export type OrderSort = "late_lines" | "late_value" | "value" | "order_date" | "entry_date" | "document" | "co" | "supplier";

export interface OrderParams {
  since: string;
  until: string;
  co: string;
  supplier: string;
  /** Part of the order number. */
  document: string;
  without_reason: boolean;
  sort: OrderSort;
  order: SortOrder;
  page: number;
  size: number;
}

export interface SupplierOrdersPage {
  items: SupplierOrder[];
  total: number;
  page: number;
  size: number;
  since: string;
  until: string;
  kpis: SupplierKpis;
  as_of: string | null;
}

export type DeliveryType = "DIRECTA" | "INDIRECTA" | "TRASLADO";

export interface LeadTime {
  co: string;
  nit: string;
  supplier_name: string | null;
  days: number | null;
  delivery_type: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export interface LeadTimePage {
  items: LeadTime[];
  total: number;
  page: number;
  size: number;
}

export interface LeadTimeUpload {
  saved: number;
  replaced: boolean;
  /** Rows not taken, «Fila 12: …». */
  problems: string[];
}

export interface Choice {
  code: string;
  name: string;
}

export interface SupplierLevelOptions {
  cos: Choice[];
  suppliers: Choice[];
  responsibles: string[];
}
