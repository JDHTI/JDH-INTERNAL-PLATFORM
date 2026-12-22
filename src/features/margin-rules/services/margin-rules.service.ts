import { apiDownload, apiFetch } from "@/shared/lib/api-client";

import type {
  ExceptionInput,
  ExceptionSaved,
  MarginRulesOverview,
  MarginRulesPermissions,
  MarginScope,
  Recompute,
  SkuExceptionsInput,
  SkuExceptionsReport,
  SupplierImportReport,
  SupplierInput,
  SupplierSaved,
} from "../types/margin-rules.types";

const BASE = "/margin-rules";

/** Open to everyone: false when the person has no access, never a 403. */
export function getMarginRulesPermissions(): Promise<MarginRulesPermissions> {
  return apiFetch<MarginRulesPermissions>(`${BASE}/permissions`);
}

export function getMarginRules(): Promise<MarginRulesOverview> {
  return apiFetch<MarginRulesOverview>(BASE);
}

/**
 * The values of a scope among the products, for the exception form. With `scope=sku` always pass
 * the supplier: without it the API lists every SKU (~28 000).
 */
export function getScopeOptions(scope: MarginScope, supplierCode: string | null): Promise<string[]> {
  return apiFetch<string[]>(`${BASE}/options`, { query: { scope, ...(supplierCode ? { supplier_code: supplierCode } : {}) } });
}

/** 404 when the supplier is not in the commercial master; 422 when a margin is not one. */
export function saveSupplier(code: string, input: SupplierInput): Promise<SupplierSaved> {
  return apiFetch<SupplierSaved>(`${BASE}/suppliers/${encodeURIComponent(code)}`, { method: "PUT", body: input });
}

/** Every commercial supplier with its current margins, in the margin master's layout. */
export function downloadSupplierTemplate(): Promise<void> {
  return apiDownload(`${BASE}/suppliers/template`, { fallbackName: "margen-proveedor.xlsx" });
}

/** The template or the Maestro Margen workbook as is. Simulates unless `apply`. */
export function importSuppliers(file: File, apply: boolean): Promise<SupplierImportReport> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<SupplierImportReport>(`${BASE}/suppliers/import`, {
    method: "POST",
    query: { apply: apply ? "true" : "false" },
    body,
  });
}

/** 409 when an active one is the same; 422 when no product matches it. */
export function createException(input: ExceptionInput): Promise<ExceptionSaved> {
  return apiFetch<ExceptionSaved>(`${BASE}/exceptions`, { method: "POST", body: input });
}

/** Creates or updates the exception of each reference, all in one go. Simulates unless `apply`. */
export function saveSkuExceptions(input: SkuExceptionsInput, apply: boolean): Promise<SkuExceptionsReport> {
  return apiFetch<SkuExceptionsReport>(`${BASE}/exceptions/skus`, {
    method: "POST",
    query: { apply: apply ? "true" : "false" },
    body: input,
  });
}

export function updateException(id: string, input: ExceptionInput): Promise<ExceptionSaved> {
  return apiFetch<ExceptionSaved>(`${BASE}/exceptions/${encodeURIComponent(id)}`, { method: "PUT", body: input });
}

/** The exception stays in the history; its products go back to the next rule. */
export function deleteException(id: string): Promise<Recompute> {
  return apiFetch<Recompute>(`${BASE}/exceptions/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** With the rules off it writes nothing: it reports how many products would change. */
export function recomputeMargins(): Promise<Recompute> {
  return apiFetch<Recompute>(`${BASE}/recompute`, { method: "POST" });
}

/** Turns the rules on and writes every product's margins. */
export function activateMarginRules(): Promise<Recompute> {
  return apiFetch<Recompute>(`${BASE}/activate`, { method: "POST" });
}
