import type { SortOrder } from "@/shared/components/sort-header";
import type { Decimal } from "@/shared/lib/format";

export type { SortOrder };

/** SIESA warehouse groups: main (BP), one-off requests (BSP), promotions and the rest. */
export type Segment = "bp" | "bsp" | "promocional" | "otras";
export type Basis = "calendario" | "habiles";
export type ItemStatus = "agotada" | "sobreinventario" | "sin_venta" | "normal";
export type ItemSort = "value" | "cost" | "days" | "qty" | "co" | "sku" | "description";

/** Empty strings are «every value»; an empty C.O. is the national total. */
export interface InventoryFilters {
  co: string;
  category: string;
  subcategory: string;
  line: string;
  manufacturer: string;
  /** The commercial supplier's code. */
  supplier: string;
  /** The customer's channel: it narrows the sales only. */
  channel: string;
  segments: Segment[];
  window_days: number;
  overstock_days: number;
  basis: Basis;
}

export interface InventoryWindow {
  since: string;
  until: string;
  calendar_days: number;
  working_days: number;
}

export interface SegmentOption {
  code: Segment;
  label: string;
}

/** One operation center, or the national total (`co` null). Values are pesos at cost. */
export interface CenterRow {
  co: string | null;
  name: string | null;
  stock_by_segment: Partial<Record<Segment, Decimal>>;
  /** The segments chosen. */
  stock: Decimal;
  /** The cost of the window's sales. */
  cost: Decimal;
  /** Days of inventory in calendar days; null without sales. */
  days: Decimal | null;
  working_days: Decimal | null;
  references_with_stock: number;
  /** References sold in the window without stock. */
  out_of_stock: number;
  overstock: number;
  overstock_value: Decimal;
  no_sales: number;
  no_sales_value: Decimal;
}

export interface InventorySummary {
  window: InventoryWindow;
  segments: SegmentOption[];
  rows: CenterRow[];
  total: CenterRow;
  stock_taken_at: string | null;
}

export interface InventoryItem {
  co: string;
  sku: string | null;
  description: string | null;
  supplier_code: string | null;
  supplier: string | null;
  category: string | null;
  subcategory: string | null;
  line: string | null;
  manufacturer: string | null;
  /** Stock at cost. */
  stock: Decimal;
  /** Units. */
  qty: Decimal;
  stock_by_segment: Partial<Record<Segment, Decimal>>;
  cost: Decimal;
  qty_sold: Decimal;
  /** In the basis asked for. */
  days: Decimal | null;
  status: ItemStatus;
  last_sale: string | null;
}

export interface ItemParams extends InventoryFilters {
  status: ItemStatus | "";
  q: string;
  sort: ItemSort;
  order: SortOrder;
  page: number;
  size: number;
}

export interface ItemPage {
  window: InventoryWindow;
  items: InventoryItem[];
  total: number;
  page: number;
  size: number;
}

export interface ProductGroup {
  category: string;
  subcategory: string | null;
  line: string | null;
}

export interface InventoryOptions {
  centers: { code: string; name: string }[];
  groups: ProductGroup[];
  manufacturers: string[];
  channels: string[];
  segments: SegmentOption[];
}
