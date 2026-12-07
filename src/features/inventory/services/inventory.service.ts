import { apiFetch } from "@/shared/lib/api-client";

import type { Breakdown, InventoryFilters, InventoryOptions, InventorySummary, ItemPage, ItemParams } from "../types/inventory.types";

const BASE = "/inventory";

/**
 * Empty values are dropped by the client; `segments` and `warehouses` go once
 * per value. Neither means the API's default (all but promotional), so the
 * screen always sends at least one of them.
 */
function filterQuery(filters: InventoryFilters) {
  return {
    co: filters.co,
    category: filters.category,
    subcategory: filters.subcategory,
    line: filters.line,
    manufacturer: filters.manufacturer,
    supplier: filters.supplier,
    channel: filters.channel,
    segments: filters.segments,
    warehouses: filters.warehouses,
    window_days: filters.window_days,
    overstock_days: filters.overstock_days,
    basis: filters.basis,
  };
}

export function getInventoryOptions(): Promise<InventoryOptions> {
  return apiFetch<InventoryOptions>(`${BASE}/options`);
}

/** One row per C.O., warehouse or product value, and the national total. Read live from the DWH: a 503 means it did not answer. */
export function getInventorySummary(filters: InventoryFilters, by: Breakdown): Promise<InventorySummary> {
  return apiFetch<InventorySummary>(`${BASE}/summary`, { query: { ...filterQuery(filters), by } });
}

export function listInventoryItems(params: ItemParams): Promise<ItemPage> {
  return apiFetch<ItemPage>(`${BASE}/items`, {
    query: {
      ...filterQuery(params),
      grain: params.grain,
      status: params.status,
      q: params.q,
      sort: params.sort,
      order: params.order,
      page: params.page,
      size: params.size,
    },
  });
}
