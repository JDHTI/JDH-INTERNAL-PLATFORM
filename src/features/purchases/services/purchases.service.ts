import { apiDownload, apiFetch } from "@/shared/lib/api-client";

import type { MonthRange, PendingBy, PendingLineParams, PendingPage, PendingSummary, PurchaseFilters, ReceivedBy, ReceivedSummary } from "../types/purchases.types";

const BASE = "/purchases";

/** Empty values are dropped by the client. */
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
  };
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

export function getReceivedSummary(filters: PurchaseFilters, range: MonthRange, by: ReceivedBy): Promise<ReceivedSummary> {
  return apiFetch<ReceivedSummary>(`${BASE}/received/summary`, { query: { ...filterQuery(filters), since: range.since, until: range.until, by } });
}

/** The breakdown on screen, with its total last. */
export function downloadReceived(filters: PurchaseFilters, range: MonthRange, by: ReceivedBy): Promise<void> {
  return apiDownload(`${BASE}/received/export`, {
    query: { ...filterQuery(filters), since: range.since, until: range.until, by },
    fallbackName: "compras-ingresadas.csv",
  });
}
