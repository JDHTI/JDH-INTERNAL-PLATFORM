import type { SyncRunBase } from "@/shared/hooks/use-sync-run";
import type { Decimal } from "@/shared/lib/format";

export type CommercialMasterKey =
  | "proveedores-comerciales"
  | "proveedores-legales"
  | "clientes"
  | "productos";

export interface CommercialPage<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface SupplierNit {
  nit: string;
  product_links: number;
  is_primary: boolean;
  confirmed: boolean;
}

export interface CommercialSupplier {
  code: string;
  name: string;
  is_active: boolean;
  product_count: number;
  active_product_count: number;
  nits: SupplierNit[];
}

export interface LegalSupplier {
  nit: string;
  branch_id: string;
  legal_name: string;
  branch_name: string | null;
  supplier_class: string | null;
  supplier_type: string | null;
  city: string | null;
  payment_condition: string | null;
  state: string | null;
  branch_state: string | null;
  is_active: boolean;
}

export interface Customer {
  nit: string;
  branch_id: string;
  legal_name: string;
  branch_name: string | null;
  establishment_name: string | null;
  channel: string | null;
  business_unit: string | null;
  business_group: string | null;
  billing_center: string | null;
  logistics_zone: string | null;
  department: string | null;
  city: string | null;
  salesperson_name: string | null;
  is_active: boolean;
}

/**
 * The margins a product carries, fractions: 0.18 is 18%. The first four are one
 * per sales channel; `margin_employee` prices the employee catalog and is not a
 * channel, so the API leaves it out of `has_margin` and the margin filter.
 * Salsamentarias is no longer a business rule (decided 2026-11-23): out of the
 * table, the edit and the template.
 */
export const MARGIN_FIELDS = [
  "margin_list",
  "margin_wholesale",
  "margin_mass_food",
  "margin_market",
  "margin_employee",
] as const;

export type MarginField = (typeof MARGIN_FIELDS)[number];

/**
 * The four channel margins. Since 2026-12-17 (API #222) they come from Ajuste de márgenes and are
 * read-only here; the API refuses another value (422). `margin_employee` is still set by hand.
 */
export const CHANNEL_MARGIN_FIELDS = ["margin_list", "margin_wholesale", "margin_mass_food", "margin_market"] as const;

export type ChannelMarginField = (typeof CHANNEL_MARGIN_FIELDS)[number];

/** `regla` since 2026-12-17: the channel margins come from Ajuste de márgenes. */
export type MarginSource = "importacion" | "manual" | "regla";

export interface CommercialProduct {
  sku: string;
  supplier_sku: string | null;
  description: string;
  state: string | null;
  is_active: boolean;
  commercial_supplier_code: string | null;
  /** The commercial supplier's name; the code alone said little. Missing on older API builds. */
  commercial_supplier_name?: string | null;
  manufacturer: string | null;
  /** VAT in points (19, 5, 0), as the quoter line's `vat_pct`. Missing on older API builds. */
  vat_pct?: Decimal | null;
  brand: string | null;
  category: string | null;
  subcategory: string | null;
  product_line: string | null;
  product_subline: string | null;
  product_group: string | null;
  pack_factor: Decimal | null;
  inventory_unit: string | null;
  main_barcode: string | null;
  /** Decimal strings; null means no margin is defined for that channel. */
  margin_list: Decimal | null;
  margin_wholesale: Decimal | null;
  margin_mass_food: Decimal | null;
  margin_market: Decimal | null;
  margin_employee: Decimal | null;
  margin_notes: string | null;
  margin_source: MarginSource | null;
  margin_updated_by: string | null;
  margin_updated_at: string | null;
  /**
   * The rule of Ajuste de márgenes behind each channel margin, by column: `proveedor`,
   * `excepcion:<uuid>` or null. Missing before API #222 and for whoever does not see margins.
   */
  margin_rules?: Partial<Record<ChannelMarginField, string | null>> | null;
  has_margin: boolean;
  liquor_tax: Decimal | null;
  liquor_tax_coast: Decimal | null;
  liquor_tax_group: string | null;
}

/**
 * Only the fields that change are sent, and null clears one. State, active and
 * the commercial supplier cannot be edited here: they come from the DWH.
 */
export type ProductPatch = Partial<
  Pick<
    CommercialProduct,
    | "description"
    | "supplier_sku"
    | "manufacturer"
    | "brand"
    | "category"
    | "subcategory"
    | "product_line"
    | "product_subline"
    | "product_group"
    | "pack_factor"
    | "inventory_unit"
    | "main_barcode"
    | "margin_list"
    | "margin_wholesale"
    | "margin_mass_food"
    | "margin_market"
    | "margin_employee"
    | "margin_notes"
    | "liquor_tax"
    | "liquor_tax_coast"
    | "liquor_tax_group"
  >
>;

/**
 * `GET /commercial/permissions`: who edits the masters, and what the products master shows the
 * person beyond the catalog (API #165). An older API sends only `can_manage`: the others count
 * as false there, so the UI shows less, never more.
 */
export interface CommercialPermissions {
  can_manage: boolean;
  /** Margins, their notes and the liquor tax (`productos-margenes`). */
  can_see_margins?: boolean;
  /** The increase history (`productos-alzas`). */
  can_see_increases?: boolean;
  /** Its analysis (`productos-analisis-alzas`). */
  can_see_increase_analysis?: boolean;
  /** The SIESA loads (`productos-lotes-alzas`). */
  can_see_increase_loads?: boolean;
}

/** `/commercial/products/sync` (API #238): a copy of the products from the DWH, by hand or daily. */
export interface ProductSyncRun extends SyncRunBase {
  queued_at: string;
  started_at: string | null;
  /** Products copied; null until it ends. */
  products: number | null;
  /** The ones the DWH no longer has: kept, inactive. */
  deactivated: number | null;
}

/** `GET /commercial/products/options`: the values the products master's dropdowns offer. */
export interface ProductFilterOptions {
  suppliers: { code: string; name: string | null }[];
  categories: string[];
}

/** `GET /commercial/customers/options`: the values the customers master's dropdowns offer (API #208). */
export interface CustomerFilterOptions {
  channels: string[];
  billing_centers: { code: string; name: string | null }[];
}

/**
 * PUT /commercial/products/{sku}/margins: the notes, the employee margin and the liquor tax. The
 * four channel margins come from Ajuste de márgenes (API #222) and are not sent. `margin_employee`
 * is kept as is when it does not arrive. Margins are fractions above 0 and below 1; `notes` null
 * or empty clears them; `liquor_tax` null means the product does not pay it, which a product that
 * already pays it cannot send.
 */
export interface ProductMarginsInput {
  margin_employee?: string;
  notes: string | null;
  liquor_tax: { national: string; coast: string; group: string } | null;
}

export interface MarginChange {
  sku: string;
  description: string | null;
  margins: Partial<Record<MarginField, { from: Decimal | null; to: Decimal | null }>>;
  /**
   * Liquor tax loaded from the same workbook, per regional: the national and
   * the Coast amounts in pesos, and the tax group. Older API builds send none.
   */
  taxes?: Partial<Record<LiquorTaxField, { from: Decimal | string | null; to: Decimal | string | null }>>;
  notes: { from: string | null; to: string | null } | null;
}

export type LiquorTaxField = "liquor_tax" | "liquor_tax_coast" | "liquor_tax_group";

export interface MarginIssue {
  row_number: number;
  sku: string | null;
  problem: string;
}

/** What uploading a margin file reports; `applied` is false for a simulation. */
export interface MarginReport {
  applied: boolean;
  rows_read: number;
  updated: number;
  unchanged: number;
  duplicated: number;
  unknown_skus: string[];
  issues: MarginIssue[];
  /** At most 500; `changes_truncated` says when there are more. */
  changes: MarginChange[];
  changes_truncated: boolean;
}

export type { HeaderFilterMode } from "@/shared/components/header-filter";

/**
 * What each master filters from its column headers (API: masters-header-filters). `prefix` for
 * codes and documents, `words` for names; the search box is the reference column's filter.
 */
export type ProductColumnFilters = {
  sku?: string;
  description?: string;
  supplier_sku?: string;
  barcode?: string;
};

export type CustomerColumnFilters = {
  nit_prefix?: string;
  legal_name?: string;
  branch_name?: string;
  establishment_name?: string;
  salesperson?: string;
};

export type CommercialSupplierColumnFilters = {
  code?: string;
  name?: string;
  nit_prefix?: string;
};

export type LegalSupplierColumnFilters = {
  nit_prefix?: string;
  legal_name?: string;
};

export type ColumnFilterParam =
  | keyof ProductColumnFilters
  | keyof CustomerColumnFilters
  | keyof CommercialSupplierColumnFilters
  | keyof LegalSupplierColumnFilters;

export interface CommercialMasterParams {
  master: CommercialMasterKey;
  /** API query parameter to value; an empty value means no filter. A list repeats the parameter. */
  filters: Record<string, string | string[]>;
  page: number;
  size: number;
}
