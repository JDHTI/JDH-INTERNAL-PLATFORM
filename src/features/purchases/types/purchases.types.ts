import type { SortOrder } from "@/shared/components/sort-header";
import type { Decimal } from "@/shared/lib/format";

export type { SortOrder };

/** Empty strings are «every value»; an empty C.O. is the whole country. */
export interface PurchaseFilters {
  co: string;
  category: string;
  subcategory: string;
  line: string;
  manufacturer: string;
  /** The commercial supplier's code (`/commercial/suppliers`). */
  supplier: string;
  /** The NIT of the order's or the document's supplier; only a table row sets it. */
  nit: string;
  /** One warehouse by code; only a table row sets it. */
  warehouse: string;
  /** One purchase order, exactly («ODC-64102»); only a table row sets it. */
  document: string;
  /**
   * A whole year or one month of it. Pending orders: the day the order was
   * placed, and a null year is every order. Purchases received: the days read.
   */
  year: number | null;
  month: number | null;
  /** Purchases received of one origin; only a row of «Origen» sets it. */
  origin: Origin | "";
  /** Purchases received of one SIESA reason, exactly; only a row of «Motivo» sets it. */
  reason: string;
}

/** Where a purchase received comes from. The import's costs and the surcharges stay out of the net. */
export type Origin = "nacional" | "importacion" | "gastos_importacion" | "sobrecostos";

export type PendingBy = "proveedor" | "nit" | "co" | "bodega" | "categoria" | "subcategoria" | "linea" | "fabricante" | "orden";
export type ReceivedBy = "mes" | "proveedor" | "nit" | "co" | "bodega" | "categoria" | "subcategoria" | "linea" | "fabricante" | "origen" | "motivo";
export type AgeBucket = "0-15" | "16-30" | "31-60" | "61+";
export type PendingSort = "value" | "days" | "order_date" | "document" | "co" | "supplier" | "sku";

/** An age bucket of the pending orders; values before VAT. */
export interface Bucket {
  label: AgeBucket;
  first_day: number;
  last_day: number | null;
  value: Decimal;
  lines: number;
  /** Share of the pending value, 0 to 1. */
  share: Decimal | null;
}

/** A row of the pending orders, or their total (`key` null, name «Total»). */
export interface PendingGroup {
  key: string | null;
  name: string | null;
  value: Decimal;
  value_with_tax: Decimal;
  orders: number;
  lines: number;
  /** Pending value of the lines older than 30 days. */
  old_value: Decimal;
  oldest_order_date: string | null;
  oldest_days: number | null;
  /** The supplier NITs' agreed delivery days, weighted by pending value. */
  agreed_lead_days: Decimal | null;
  /** Average days from order to entry of the last 90 days. */
  real_lead_days: Decimal | null;
}

export interface PendingSummary {
  read_at: string;
  by: PendingBy;
  buckets: Bucket[];
  rows: PendingGroup[];
  total: PendingGroup;
}

export interface PendingLine {
  document: string;
  status: string | null;
  co: string;
  warehouse: string | null;
  sku: string | null;
  description: string | null;
  supplier_code: string | null;
  supplier: string | null;
  category: string | null;
  line: string | null;
  nit: string | null;
  nit_name: string | null;
  order_date: string | null;
  days: number;
  bucket: AgeBucket;
  qty_ordered: Decimal;
  qty_received: Decimal;
  qty_pending: Decimal;
  value: Decimal;
  value_with_tax: Decimal;
}

export interface PendingLineParams extends PurchaseFilters {
  q: string;
  bucket: AgeBucket | "";
  sort: PendingSort;
  order: SortOrder;
  page: number;
  size: number;
}

export interface PendingPage {
  read_at: string;
  items: PendingLine[];
  total: number;
  page: number;
  size: number;
}

/** A row of the purchases received, or their total (`key` null). Values before VAT. */
export interface EntryGroup {
  /** Month «2026-11», supplier code, NIT, C.O., warehouse, origin, SIESA reason (null: «Sin motivo»)… */
  key: string | null;
  name: string | null;
  /** National entries (EA) plus the imported goods. */
  entries: Decimal;
  /** Returns to suppliers, positive. */
  returns: Decimal;
  /** Entries minus returns: the total of «compras». */
  net: Decimal;
  /** The imported goods, already inside `entries` and `net`. */
  imports: Decimal;
  /** Freight, port, customs and taxes of the imports, outside the net. */
  import_costs: Decimal;
  /** Purchase cost adjustments (SBC), outside the net. */
  surcharges: Decimal;
  /** Entry documents (EA and EAI of goods). */
  documents: number;
  orders: number;
  references: number;
  suppliers: number;
  real_lead_days: Decimal | null;
}

export interface ReceivedSummary {
  since: string;
  until: string;
  /** The last day with entries in the DWH. */
  data_until: string | null;
  by: ReceivedBy;
  rows: EntryGroup[];
  total: EntryGroup;
}
