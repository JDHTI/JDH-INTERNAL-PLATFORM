import { apiFetch } from "@/shared/lib/api-client";

import type {
  PriceChangeOptionFilters,
  PriceChangeOptions,
  PriceChangePage,
  PriceChangeParams,
} from "../types/price-changes.types";

const BASE = "/commercial/price-changes";

const filterQuery = ({ q, supplier, category, month, status, pending }: PriceChangeOptionFilters) => ({
  q: q || undefined,
  supplier: supplier || undefined,
  category: category || undefined,
  month: month || undefined,
  status: status || undefined,
  pending: pending ? "true" : undefined,
});

/** The price changes, the latest increase first, with the counts of the filter. 403 without the module. */
export function listPriceChanges(params: PriceChangeParams): Promise<PriceChangePage> {
  return apiFetch<PriceChangePage>(BASE, { query: { ...filterQuery(params), page: params.page, size: params.size } });
}

/** Suppliers, categories and months under the other filters, so the dropdowns chain. */
export function getPriceChangeOptions(filters: PriceChangeOptionFilters): Promise<PriceChangeOptions> {
  return apiFetch<PriceChangeOptions>(`${BASE}/options`, { query: filterQuery(filters) });
}
