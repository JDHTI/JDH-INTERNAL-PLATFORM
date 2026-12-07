import type { SortOrder } from "@/shared/components/sort-header";
import type { Decimal } from "@/shared/lib/format";

export type { SortOrder };

/** SIESA warehouse groups: main (BP), one-off requests (BSP), promotions and the rest. */
export type Segment = "bp" | "bsp" | "promocional" | "otras";
export type Basis = "calendario" | "habiles";
export type ItemStatus = "agotada" | "sobreinventario" | "sin_venta" | "normal";
export type ItemSort = "value" | "cost" | "days" | "qty" | "co" | "warehouse" | "sku" | "description";
/** What each row of the table is. */
export type Breakdown = "co" | "bodega" | "categoria" | "subcategoria" | "linea" | "fabricante" | "proveedor";
/** co: a reference per C.O.; bodega: a reference per warehouse chosen. */
export type ItemGrain = "co" | "bodega";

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
  /** Whole segments counted. */
  segments: Segment[];
  /**
   * Single warehouses counted besides the segments, by code as SIESA writes it.
   * With neither, the API counts all but the promotional ones.
   */
  warehouses: string[];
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

/**
 * One row of the breakdown, or the national total (`key` null). `key` is the
 * C.O., the warehouse or the product value; a row without a value has `key`
 * null and a name like «Sin categoría». Values are pesos at cost.
 */
export interface GroupRow {
  key: string | null;
  name: string | null;
  /** The C.O. of a center's or a warehouse's row. */
  co: string | null;
  /** The warehouse's segment, by warehouse. */
  segment: Segment | null;
  stock_by_segment: Partial<Record<Segment, Decimal>>;
  /** The warehouses chosen. */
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
  by: Breakdown;
  segments: SegmentOption[];
  rows: GroupRow[];
  total: GroupRow;
  stock_taken_at: string | null;
}

export interface InventoryItem {
  co: string;
  /** With `grain=bodega`. */
  warehouse: string | null;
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
  grain: ItemGrain;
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
  /** Active warehouses, and inactive ones that still hold stock. */
  warehouses: WarehouseOption[];
}

export interface WarehouseOption {
  code: string;
  name: string;
  co: string | null;
  segment: Segment;
  /** It holds stock today. */
  has_stock: boolean;
  active: boolean;
}
