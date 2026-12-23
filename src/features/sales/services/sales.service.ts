import { apiDownload, apiFetch } from "@/shared/lib/api-client";

import type { BreakdownParams, SalesBreakdown, SalesFilters, SalesSummary } from "../types/sales.types";

const BASE = "/sales";

/** Empty values are dropped by the client; `segments` and `warehouses` go once per value. */
function filterQuery(filters: SalesFilters) {
  return {
    year: filters.year,
    month: filters.month,
    co: filters.co,
    segments: filters.segments,
    warehouses: filters.warehouses,
    category: filters.category,
    subcategory: filters.subcategory,
    line: filters.line,
    manufacturer: filters.manufacturer,
    supplier: filters.supplier,
    channel: filters.channel,
    reference: filters.reference,
    discounts: filters.discounts,
  };
}

/** The cards and the series; the API picks the series' grain from the period. */
export function getSalesSummary(filters: SalesFilters): Promise<SalesSummary> {
  return apiFetch<SalesSummary>(`${BASE}/summary`, { query: filterQuery(filters) });
}

export function getSalesBreakdown(filters: SalesFilters, params: BreakdownParams): Promise<SalesBreakdown> {
  return apiFetch<SalesBreakdown>(`${BASE}/breakdown`, { query: { ...filterQuery(filters), ...params } });
}

/** The breakdown on screen as CSV, every row of it. */
export function downloadSalesBreakdown(filters: SalesFilters, params: Omit<BreakdownParams, "page" | "size">): Promise<void> {
  return apiDownload(`${BASE}/breakdown/export`, { query: { ...filterQuery(filters), ...params }, fallbackName: "ventas-margenes.csv" });
}
