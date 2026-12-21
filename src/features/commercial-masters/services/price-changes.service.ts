import { apiFetch } from "@/shared/lib/api-client";

import type {
  PriceChangeOptionFilters,
  PriceChangeOptions,
  PriceChangePage,
  PriceChangeParams,
  PriceChangeSite,
} from "../types/price-changes.types";

const BASE = "/commercial/price-changes";

const filterQuery = ({ q, supplier, category, month, status, pending, co, group }: PriceChangeOptionFilters) => ({
  q: q || undefined,
  supplier: supplier || undefined,
  category: category || undefined,
  month: month || undefined,
  status: status || undefined,
  pending: pending ? "true" : undefined,
  co: co.length > 0 ? co : undefined,
  group: group.length > 0 ? group : undefined,
});

/** The price changes, the latest increase first, with the counts of the filter. 403 without the module. */
export function listPriceChanges(params: PriceChangeParams): Promise<PriceChangePage> {
  return apiFetch<PriceChangePage>(BASE, { query: { ...filterQuery(params), page: params.page, size: params.size } });
}

/** Suppliers, categories and months under the other filters, so the dropdowns chain. */
export function getPriceChangeOptions(filters: PriceChangeOptionFilters): Promise<PriceChangeOptions> {
  return apiFetch<PriceChangeOptions>(`${BASE}/options`, { query: filterQuery(filters) });
}

/** The operation centers and warehouse groups of the regional filter. 503 without the DWH. */
export function listPriceChangeSites(): Promise<PriceChangeSite[]> {
  return apiFetch<PriceChangeSite[]>(`${BASE}/sites`);
}
