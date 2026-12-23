import { apiDownload, apiFetch } from "@/shared/lib/api-client";
import { periodQuery } from "@/shared/lib/period";

import type { PendingBy, PendingLineParams, PendingPage, PendingSummary, PurchaseFilters, ReceivedBy, ReceivedSummary } from "../types/purchases.types";

const BASE = "/purchases";

/** Empty values are dropped by the client; a null year sends no period at all. */
function filterQuery(filters: PurchaseFilters) {
  return {
    co: filters.co,
    category: filters.category,
    subcategory: filters.subcategory,
    line: filters.line,
    manufacturer: filters.manufacturer,
    supplier: filters.supplier,
    nit: filters.nit,
    warehouse: filters.warehouse,
    document: filters.document,
    ...periodQuery(filters),
  };
}

/** The origin and the reason narrow the purchases received only. */
function receivedQuery(filters: PurchaseFilters) {
  return { ...filterQuery(filters), origin: filters.origin, reason: filters.reason };
}

export function getPendingSummary(filters: PurchaseFilters, q: string, by: PendingBy): Promise<PendingSummary> {
  return apiFetch<PendingSummary>(`${BASE}/pending/summary`, { query: { ...filterQuery(filters), q, by } });
}

export function listPendingLines(params: PendingLineParams): Promise<PendingPage> {
  return apiFetch<PendingPage>(`${BASE}/pending/lines`, {
    query: { ...filterQuery(params), q: params.q, bucket: params.bucket, sort: params.sort, order: params.order, page: params.page, size: params.size },
  });
}

/** Every pending line of the filters, oldest first, as the CSV Excel in Spanish opens. */
export function downloadPending(filters: PurchaseFilters, q: string): Promise<void> {
  return apiDownload(`${BASE}/pending/export`, { query: { ...filterQuery(filters), q }, fallbackName: "odc-pendientes.csv" });
}

export function getReceivedSummary(filters: PurchaseFilters, by: ReceivedBy): Promise<ReceivedSummary> {
  return apiFetch<ReceivedSummary>(`${BASE}/received/summary`, { query: { ...receivedQuery(filters), by } });
}

/** The breakdown on screen, with its total last. */
export function downloadReceived(filters: PurchaseFilters, by: ReceivedBy): Promise<void> {
  return apiDownload(`${BASE}/received/export`, { query: { ...receivedQuery(filters), by }, fallbackName: "compras-ingresadas.csv" });
}
