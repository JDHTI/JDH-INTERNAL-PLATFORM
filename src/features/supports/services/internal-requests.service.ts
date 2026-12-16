import { apiFetch } from "@/shared/lib/api-client";

import type {
  DirectRequestInput,
  TargetMargins,
  InternalApproval,
  InternalRequestInput,
  InternalRequestPage,
  InternalRequestParams,
  InternalSupportRequest,
  RequestApprovers,
  RequestAttachment,
} from "../types/internal-request.types";
import type { DeleteResult } from "../types/request.types";
import type { AttachmentView } from "../types/support.types";

const path = (id: string) => `/internal-support-requests/${encodeURIComponent(id)}`;

export const listInternalRequests = (params: InternalRequestParams) =>
  apiFetch<InternalRequestPage>("/internal-support-requests", { query: { ...params } });

export const getInternalRequest = (id: string, mine = false) =>
  apiFetch<InternalSupportRequest>(path(id), { query: { mine } });

export const createInternalRequest = (quotationId: string, body: InternalRequestInput) =>
  apiFetch<InternalSupportRequest>(`/quotations/${encodeURIComponent(quotationId)}/support-requests`, {
    method: "POST",
    body,
  });

/** No quotation: one customer and SKUs of one supplier, each under its current margin. */
export const createDirectRequest = (body: DirectRequestInput) =>
  apiFetch<InternalSupportRequest>("/internal-support-requests", { method: "POST", body });

/** The coordinators and directors a request can be assigned to; 503 when the DWH does not answer. */
export const getRequestApprovers = (customerNit: string | null) =>
  apiFetch<RequestApprovers>("/internal-support-requests/approvers", { query: customerNit ? { customer_nit: customerNit } : {} });

/** 422 for an unknown customer (the NIT may carry its check digit); unknown SKUs are left out. */
export const getTargetMargins = (customerNit: string, skus: string[]) =>
  apiFetch<TargetMargins>("/internal-support-requests/target-margins", { query: { customer_nit: customerNit, sku: skus } });

export const approveInternalRequest =(id: string, body: InternalApproval) =>
  apiFetch<InternalSupportRequest>(`${path(id)}/approve`, { method: "POST", body });

/** For good, 1 to 500 at once (`can_delete` only). What was approved stays in the supports. */
export const deleteInternalRequests = (ids: string[]) =>
  apiFetch<DeleteResult>("/internal-support-requests/delete", { method: "POST", body: { ids } });

export const rejectInternalRequest = (id: string, body: { version: number; reason: string }) =>
  apiFetch<InternalSupportRequest>(`${path(id)}/reject`, { method: "POST", body });

/** Newest first; the requester and the reviewers read them, the rest get a 404. */
export const listRequestAttachments = (id: string) => apiFetch<RequestAttachment[]>(`${path(id)}/attachments`);

/**
 * 1 to 10 files with an optional description, pending or decided. Only who decides requests
 * (403 otherwise); the document manager applies its type and size limits (422).
 */
export function attachToRequest(id: string, files: File[], description: string): Promise<RequestAttachment[]> {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  if (description.trim()) form.append("description", description.trim());
  return apiFetch<RequestAttachment[]>(`${path(id)}/attachments`, { method: "POST", body: form });
}

/** A short-lived signed link: asked for on click and used at once. */
export const viewRequestAttachment = (id: string, documentId: string, download: boolean) =>
  apiFetch<AttachmentView>(`${path(id)}/attachments/${encodeURIComponent(documentId)}/view`, { query: { download } });

/** Only who decides requests (403 otherwise). */
export const removeRequestAttachment = (id: string, documentId: string) =>
  apiFetch<void>(`${path(id)}/attachments/${encodeURIComponent(documentId)}`, { method: "DELETE" });
