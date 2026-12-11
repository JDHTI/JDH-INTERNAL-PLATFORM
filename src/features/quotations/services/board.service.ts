import { apiFetch } from "@/shared/lib/api-client";

import type {
  BoardActionResult,
  BoardFacets,
  BoardFilters,
  BoardKey,
  BoardOverview,
  BoardPage,
  BoardRow,
  BoardSync,
  ReviewStatus,
} from "../types/quotations.types";

const BASE = "/price-list-updates/main";

/** Every main list on the board, with its update's counts once built, and the filter options. */
export function getBoardOverview(): Promise<BoardOverview> {
  return apiFetch<BoardOverview>(BASE);
}

/**
 * Queues the sync of the 14 lists with the day's loads (a background job: list 1
 * alone takes minutes). 409 when the worker is off or one is already running.
 */
export function syncBoard(): Promise<BoardSync> {
  return apiFetch<BoardSync>(`${BASE}/sync`, { method: "POST" });
}

function filterQuery(filters: BoardFilters) {
  return {
    lists: filters.lists,
    q: filters.q.trim() || undefined,
    // A list to keep or a list to leave out, never both: an exclusion with nothing left out is no filter.
    suppliers: filters.excludeSuppliers === null ? filters.suppliers : [],
    exclude_suppliers: filters.excludeSuppliers ?? [],
    categories: filters.excludeCategories === null ? filters.categories : [],
    exclude_categories: filters.excludeCategories ?? [],
    warehouses: filters.warehouses,
    chip: filters.chip ?? undefined,
    trend: filters.trend ?? undefined,
    without_list_price: filters.withoutListPrice ? "true" : undefined,
    not_listed: filters.notListed ? "true" : undefined,
    // True is the API's default; only the change is sent.
    in_stock: filters.inStock ? undefined : "false",
  };
}

/** One page of the board: rows of every main list (or the chosen ones), filtered and sorted. */
export function getBoardRows(filters: BoardFilters, page: number, size: number): Promise<BoardPage> {
  return apiFetch<BoardPage>(`${BASE}/rows`, {
    query: { ...filterQuery(filters), sort: filters.sort, desc: filters.desc ? "true" : undefined, page, size },
  });
}

/** The supplier and category options under the filter, each read without its own filter, with their row counts. */
export function getBoardFacets(filters: BoardFilters): Promise<BoardFacets> {
  return apiFetch<BoardFacets>(`${BASE}/facets`, { query: filterQuery(filters) });
}

/** Every row of the filter (at most 10,000), to act on all of them. */
export function getBoardKeys(filters: BoardFilters): Promise<BoardKey[]> {
  return apiFetch<BoardKey[]>(`${BASE}/keys`, { query: filterQuery(filters) });
}

/** New prices (whole pesos) or `null` to clear; a new price sends the item back to unmarked. */
export function setBoardPrices(changes: (BoardKey & { new_price: string | null })[]): Promise<BoardActionResult> {
  return apiFetch<BoardActionResult>(`${BASE}/prices`, { method: "PUT", body: { changes } });
}

/** Prices the rows at their optimal or minimum price, or clears them. */
export function applyBoardPrices(keys: BoardKey[], mode: "optimo" | "minimo" | "limpiar"): Promise<BoardActionResult> {
  return apiFetch<BoardActionResult>(`${BASE}/apply`, { method: "POST", body: { keys, mode } });
}

export function reviewBoardRows(keys: BoardKey[], status: ReviewStatus): Promise<BoardActionResult> {
  return apiFetch<BoardActionResult>(`${BASE}/review`, { method: "PUT", body: { keys, status } });
}

export function setBoardNote(key: BoardKey, note: string): Promise<BoardRow> {
  return apiFetch<BoardRow>(`${BASE}/note`, { method: "PUT", body: { ...key, note } });
}
