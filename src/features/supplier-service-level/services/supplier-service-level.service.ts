import { apiFetch } from "@/shared/lib/api-client";

import type {
  BoardBreakdown,
  BoardFilters,
  BreakdownParams,
  DeliveryType,
  SupplierBoard,
  LeadTime,
  LeadTimePage,
  LeadTimeUpload,
  LineFilters,
  LineParams,
  OrderParams,
  OriginalOrderResult,
  ReasonKind,
  SupplierLevelOptions,
  SupplierLevelPermissions,
  SupplierLine,
  SupplierLinesPage,
  SupplierOrdersPage,
  SupplierReason,
} from "../types/supplier-service-level.types";

const BASE = "/supplier-service-level";

/** Open: a role without the keys answers false, not 403. */
export function getSupplierLevelPermissions(): Promise<SupplierLevelPermissions> {
  return apiFetch<SupplierLevelPermissions>(`${BASE}/permissions`);
}

/** The C.O. and suppliers (by NIT) of the period, and the reasons' responsibles. */
export function getSupplierLevelOptions(since: string, until: string): Promise<SupplierLevelOptions> {
  return apiFetch<SupplierLevelOptions>(`${BASE}/options`, { query: { since, until } });
}

/** Empty values are dropped by the client, so the API reads its defaults (the current month). */
function lineQuery(filters: LineFilters) {
  return {
    since: filters.since,
    until: filters.until,
    co: filters.co,
    supplier: filters.supplier,
    document: filters.document,
    q: filters.q,
    status: filters.status,
    delay_reason: filters.delay_reason,
    shortage_reason: filters.shortage_reason,
    dates_to_review: filters.dates_to_review,
  };
}

export function listSupplierLines(params: LineParams): Promise<SupplierLinesPage> {
  return apiFetch<SupplierLinesPage>(`${BASE}/lines`, {
    query: { ...lineQuery(params), sort: params.sort, order: params.order, page: params.page, size: params.size },
  });
}

/** One reason, or none, for up to 500 lines; the API checks that each line takes that kind. */
export function setLinesReason(kind: ReasonKind, lineKeys: string[], reasonId: string | null): Promise<{ updated: number; items: SupplierLine[] }> {
  return apiFetch(`${BASE}/lines/reason`, { method: "PUT", body: { kind, line_keys: lineKeys, reason_id: reasonId } });
}

/** Empty takes the observation away. */
export function setLineNote(lineKey: string, note: string | null): Promise<SupplierLine> {
  return apiFetch<SupplierLine>(`${BASE}/lines/${encodeURIComponent(lineKey)}/note`, { method: "PUT", body: { note } });
}

/**
 * Writes the original order of a whole order (`ODC-35000` or `35000`), or with
 * null goes back to the automatic rule. 422 when it does not exist, is of another
 * supplier or is later; 404 when the order is not in the platform.
 */
export function setOriginalOrder(co: string, document: string, original: string | null): Promise<OriginalOrderResult> {
  return apiFetch<OriginalOrderResult>(`${BASE}/orders/original`, { method: "PUT", body: { co, document, original } });
}

export function listSupplierOrders(params: OrderParams): Promise<SupplierOrdersPage> {
  return apiFetch<SupplierOrdersPage>(`${BASE}/orders`, {
    query: {
      since: params.since,
      until: params.until,
      co: params.co,
      supplier: params.supplier,
      document: params.document,
      without_reason: params.without_reason,
      sort: params.sort,
      order: params.order,
      page: params.page,
      size: params.size,
    },
  });
}

/** A reason of delay for every late line of up to 200 orders; answers how many lines took it. */
export function setOrdersReason(orders: { co: string; document: string }[], reasonId: string | null): Promise<{ updated: number }> {
  return apiFetch(`${BASE}/orders/reason`, { method: "PUT", body: { orders, reason_id: reasonId } });
}

function boardQuery(filters: BoardFilters) {
  return {
    since: filters.since,
    until: filters.until,
    co: filters.co,
    supplier: filters.supplier,
    sku: filters.sku,
    q: filters.q,
    status: filters.status,
    supplier_class: filters.supplier_class,
    item_class: filters.item_class,
    delay_reason: filters.delay_reason,
    shortage_reason: filters.shortage_reason,
    delay_responsible: filters.delay_responsible,
    shortage_responsible: filters.shortage_responsible,
  };
}

/** The six cards and the same sums by C.O.; every filter narrows them. */
export function getSupplierBoard(filters: BoardFilters): Promise<SupplierBoard> {
  return apiFetch<SupplierBoard>(`${BASE}/dashboard`, { query: boardQuery(filters) });
}

/** One board table; `filters` says which filters a click on a row sets. */
export function getSupplierBreakdown(params: BreakdownParams): Promise<BoardBreakdown> {
  return apiFetch<BoardBreakdown>(`${BASE}/dashboard/breakdown`, {
    query: { ...boardQuery(params), dimension: params.dimension, sort: params.sort, order: params.order, page: params.page, size: params.size },
  });
}

export function listSupplierReasons(kind: ReasonKind | null, includeInactive: boolean): Promise<SupplierReason[]> {
  return apiFetch<SupplierReason[]>(`${BASE}/reasons`, { query: { kind: kind ?? undefined, include_inactive: includeInactive } });
}

export function createSupplierReason(kind: ReasonKind, name: string, responsible: string): Promise<SupplierReason> {
  return apiFetch<SupplierReason>(`${BASE}/reasons`, { method: "POST", body: { kind, name, responsible } });
}

export function updateSupplierReason(id: string, patch: { name?: string; responsible?: string; is_active?: boolean }): Promise<SupplierReason> {
  return apiFetch<SupplierReason>(`${BASE}/reasons/${encodeURIComponent(id)}`, { method: "PATCH", body: patch });
}

export function listLeadTimes(params: { co: string; q: string; page: number; size: number }): Promise<LeadTimePage> {
  return apiFetch<LeadTimePage>(`${BASE}/lead-times`, { query: params });
}

export function saveLeadTime(body: { co: string; nit: string; supplier_name?: string | null; days: number | null; delivery_type: DeliveryType | null }): Promise<LeadTime> {
  return apiFetch<LeadTime>(`${BASE}/lead-times`, { method: "PUT", body });
}

export function deleteLeadTime(co: string, nit: string): Promise<void> {
  return apiFetch<void>(`${BASE}/lead-times/${encodeURIComponent(co)}/${encodeURIComponent(nit)}`, { method: "DELETE" });
}

/** The area's «Tiempos de entrega Proveedor» workbook; `replace` drops the ones it does not have. */
export function uploadLeadTimes(file: File, replace: boolean): Promise<LeadTimeUpload> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<LeadTimeUpload>(`${BASE}/lead-times/upload`, { method: "POST", body, query: { replace: String(replace) } });
}
