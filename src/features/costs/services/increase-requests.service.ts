import { apiBlob, apiDownload, apiFetch } from "@/shared/lib/api-client";

import type {
  IncreaseRequestDetail,
  IncreaseRequestPage,
  IncreaseUploadReport,
  LineInput,
  LinePatch,
  NoticeSelection,
  RequestStatus,
  SupplierItem,
  SupplierNoveltyFilters,
  SupplierNoveltyPage,
} from "../types/increase-requests.types";

const COSTS = "/costs";
const REQUESTS = `${COSTS}/increase-requests`;
const requestPath = (id: string) => `${REQUESTS}/${encodeURIComponent(id)}`;

/** The supplier's active products with their old cost, for the manual form. */
export function listSupplierItems(supplierCode: string, q: string): Promise<SupplierItem[]> {
  return apiFetch<SupplierItem[]>(`${REQUESTS}/items`, { query: { supplier_code: supplierCode, q: q || undefined } });
}

/** The supplier's MAESTRA, saved under the name the API gives it. */
export function downloadTemplate(supplierCode: string): Promise<void> {
  return apiDownload(`${REQUESTS}/template`, {
    query: { supplier_code: supplierCode },
    fallbackName: `MAESTRA ${supplierCode}.xlsx`,
  });
}

/**
 * Without `apply` it only reads the workbook and reports (and checks the
 * support's type and size); with it, it creates the request.
 */
export function uploadIncreaseWorkbook(
  supplierCode: string,
  file: File,
  note: string,
  support: File | null,
  apply: boolean
): Promise<IncreaseUploadReport> {
  const body = new FormData();
  body.append("file", file);
  if (note.trim()) body.append("note", note.trim());
  if (support) body.append("support", support);
  return apiFetch<IncreaseUploadReport>(`${REQUESTS}/upload`, {
    method: "POST",
    query: { supplier_code: supplierCode, apply: apply ? "true" : "false" },
    body,
  });
}

export function createIncreaseRequest(supplierCode: string, note: string, lines: LineInput[]): Promise<IncreaseRequestDetail> {
  return apiFetch<IncreaseRequestDetail>(REQUESTS, {
    method: "POST",
    body: { supplier_code: supplierCode, note: note.trim() || null, lines },
  });
}

export function listIncreaseRequests(params: {
  status: RequestStatus | "";
  supplier: string;
  page: number;
  size: number;
}): Promise<IncreaseRequestPage> {
  return apiFetch<IncreaseRequestPage>(REQUESTS, {
    query: { status: params.status || undefined, supplier: params.supplier || undefined, page: params.page, size: params.size },
  });
}

export function getIncreaseRequest(id: string): Promise<IncreaseRequestDetail> {
  return apiFetch<IncreaseRequestDetail>(requestPath(id));
}

export function downloadRequestFile(id: string, fallbackName: string): Promise<void> {
  return apiDownload(`${requestPath(id)}/file`, { fallbackName });
}

/**
 * The increase notice: every approved line, loaded in SIESA or not
 * (`X-Notice-Pending` counts the ones still pending), then the supplier
 * novelties of the picked requests (`X-Notice-Novelties`). 422 only when there
 * is nothing to tell.
 */
export async function generateNotice(
  selection: NoticeSelection
): Promise<{ blob: Blob; filename: string | null; rows: number; pending: number; novelties: number; increment: string | null }> {
  const { blob, filename, headers } = await apiBlob(`${REQUESTS}/notice`, undefined, { body: selection });
  return {
    blob,
    filename,
    rows: Number(headers.get("X-Notice-Rows") ?? 0),
    pending: Number(headers.get("X-Notice-Pending") ?? 0),
    novelties: Number(headers.get("X-Notice-Novelties") ?? 0),
    // The increment the prices took, only when it was asked for.
    increment: headers.get("X-Notice-Increment"),
  };
}

export function listSupplierNovelties(params: SupplierNoveltyFilters & { page: number; size: number }): Promise<SupplierNoveltyPage> {
  return apiFetch<SupplierNoveltyPage>(`${COSTS}/supplier-novelties`, {
    query: {
      supplier: params.supplier,
      kind: params.kind,
      observation: params.observation,
      q: params.q,
      since: params.since,
      until: params.until,
      page: params.page,
      size: params.size,
    },
  });
}

/** «Comunicado novedades proveedor»: the picked novelties, or without ids every one of the filters. */
export async function generateNoveltyNotice(selection: { ids: string[] } | SupplierNoveltyFilters): Promise<{ blob: Blob; filename: string | null }> {
  const body = "ids" in selection ? selection : Object.fromEntries(Object.entries(selection).map(([key, value]) => [key, value || null]));
  const { blob, filename } = await apiBlob(`${COSTS}/supplier-novelties/notice`, undefined, { body });
  return { blob, filename };
}

/** The support's file; `inline` serves it to show in the browser. */
export function getRequestSupport(id: string, inline: boolean): Promise<{ blob: Blob; filename: string | null }> {
  return apiBlob(`${requestPath(id)}/support`, inline ? { inline: "true" } : undefined);
}

/** Attaches or replaces the support while the request is in review. */
export function putRequestSupport(id: string, file: File): Promise<IncreaseRequestDetail> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<IncreaseRequestDetail>(`${requestPath(id)}/support`, { method: "PUT", body });
}

export function deleteRequestSupport(id: string): Promise<IncreaseRequestDetail> {
  return apiFetch<IncreaseRequestDetail>(`${requestPath(id)}/support`, { method: "DELETE" });
}

export function updateRequestLine(id: string, lineId: string, patch: LinePatch): Promise<IncreaseRequestDetail> {
  return apiFetch<IncreaseRequestDetail>(`${requestPath(id)}/lines/${encodeURIComponent(lineId)}`, { method: "PATCH", body: patch });
}

export function approveIncreaseRequest(id: string, note: string): Promise<IncreaseRequestDetail> {
  return apiFetch<IncreaseRequestDetail>(`${requestPath(id)}/approve`, { method: "POST", body: { note: note.trim() || null } });
}

/** The reason is required. */
export function rejectIncreaseRequest(id: string, note: string): Promise<IncreaseRequestDetail> {
  return apiFetch<IncreaseRequestDetail>(`${requestPath(id)}/reject`, { method: "POST", body: { note: note.trim() } });
}
