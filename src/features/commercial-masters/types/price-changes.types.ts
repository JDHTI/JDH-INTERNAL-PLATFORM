import type { WarehouseClass } from "@/shared/components/warehouse-scope-select";
import type { Decimal } from "@/shared/lib/format";

import type { IncreaseStatus, MonthOption, SupplierOption } from "./price-increases.types";

/**
 * The optimal list price each margin list gives with the new cost (API: `techo(costo nuevo ×
 * (1 + incremento de la familia) / (1 − margen))`), per inventory unit and before VAT. Null when
 * the product has no margin for the list or the row has no new cost.
 */
export interface OptimalPrices {
  food_service: Decimal | null;
  mayoristas: Decimal | null;
  masivo_food: Decimal | null;
}

/**
 * One cost change of a reference as Comercial sees it (`/commercial/price-changes`): never a
 * cost, only what it means for the price. Read only.
 */
export interface PriceChange {
  id: string;
  sku: string;
  description: string | null;
  supplier_code: string | null;
  supplier_name: string | null;
  category: string | null;
  /** Inventory unit the prices are in. */
  unit: string | null;
  /** «NACIONAL», «ANTIOQUIA»…: a reference may have two rows on one day, one per regional. */
  regional: string | null;
  increased_on: string | null;
  notified_on: string | null;
  /** The new cost against the old one, as a fraction: 0.165 is 16,5 %. */
  variation_pct: Decimal | null;
  status: IncreaseStatus | null;
  status_label: string | null;
  /** SIESA does not have it yet. */
  is_pending: boolean;
  optimal_prices: OptimalPrices;
}

export interface PriceChangeCounts {
  subio: number;
  bajo: number;
  estable: number;
  pendientes: number;
}

export interface PriceChangePage {
  items: PriceChange[];
  total: number;
  page: number;
  size: number;
  /** Counts of the whole filter, not the page. */
  counts: PriceChangeCounts;
}

export interface PriceChangeParams {
  /** Reference prefix or description. */
  q: string;
  supplier: string;
  category: string;
  /** "YYYY-MM", by the increase date. */
  month: string;
  status: IncreaseStatus | "";
  /** Only the ones SIESA does not have yet. */
  pending: boolean;
  /** Operation centers by code (API #232); none is every one. */
  co: string[];
  /** Warehouse groups ticked inside those centers: "001:BP", "001:BSP", "001:PROMO". */
  group: string[];
  page: number;
  size: number;
}

/** What the dropdowns offer; each list follows the other filters. */
export interface PriceChangeOptions {
  suppliers: SupplierOption[];
  categories: string[];
  /** The latest month first. */
  months: MonthOption[];
}

/**
 * An active operation center of the regional and warehouse filter (`/price-changes/sites`, API
 * #232), by code, with the warehouses of its groups. `warehouses` empty: none to tick.
 */
export interface PriceChangeSite {
  code: string;
  name: string | null;
  regional_code: string | null;
  regional_name: string | null;
  warehouses: { code: string; name: string | null; classification: WarehouseClass; classification_label: string }[];
}

/** The filters the options follow: every one but the list each option describes. */
export type PriceChangeOptionFilters = Omit<PriceChangeParams, "page" | "size">;
