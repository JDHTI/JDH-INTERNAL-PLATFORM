import { apiBlob, apiDownload, apiFetch } from "@/shared/lib/api-client";

import { findCommercialMaster } from "../config/masters.config";
import type {
  CommercialMasterParams,
  CommercialPage,
  CommercialPermissions,
  CommercialProduct,
  MarginReport,
  ProductFilterOptions,
  CustomerFilterOptions,
  ProductMarginsInput,
  ProductPatch,
  ProductSyncRun,
} from "../types/commercial-master.types";
import type {
  AnalysisPage,
  AnalysisParams,
  AnalysisSelection,
  IncreaseFilterOptions,
  PriceIncrease,
  PriceIncreasePage,
  PriceIncreaseFilters,
  PriceIncreaseParams,
  PriceIncreaseReport,
  SiesaLoadDetail,
  SiesaLoadPage,
  SiesaLoadResult,
  SiesaLoadSelection,
  SiesaLoadSource,
  SiesaLoadStatus,
} from "../types/price-increases.types";

/** Rows stay untyped here: the table is driven by each master's column list. */
export type MasterRow = Record<string, unknown>;

/** The search box travels as one more filter, under its master's `search.param`. */
export async function listCommercialMaster({ master, filters, page, size }: CommercialMasterParams): Promise<CommercialPage<MasterRow>> {
  const def = findCommercialMaster(master);
  if (!def) throw new Error(`Maestro desconocido: ${master}`);
  return apiFetch<CommercialPage<MasterRow>>(def.endpoint, { query: { ...filters, page, size } });
}

/**
 * Whether this person edits the products master (product, margins, margin and increase loads):
 * `manage` on `maestros` in BI, or an administrator. And what it shows them beyond the catalog
 * (API #165): the margins and liquor tax, the increase history, its analysis and its loads.
 */
export async function getCommercialPermissions(): Promise<CommercialPermissions> {
  return apiFetch<CommercialPermissions>("/commercial/permissions");
}

/** The suppliers and categories the products master's dropdowns offer, from the master itself. */
export async function getProductFilterOptions(): Promise<ProductFilterOptions> {
  return apiFetch<ProductFilterOptions>("/commercial/products/options");
}

const PRODUCT_SYNC = "/commercial/products/sync";

/** The latest copy of the products from the DWH, by hand or daily; null when none has run. */
export async function getProductSync(): Promise<ProductSyncRun | null> {
  return apiFetch<ProductSyncRun | null>(PRODUCT_SYNC);
}

/**
 * Queues a copy of what the DWH has now (202; it runs in the background). Managers only (403);
 * 409 when one is in course or the background jobs are off.
 */
export async function startProductSync(): Promise<ProductSyncRun> {
  return apiFetch<ProductSyncRun>(PRODUCT_SYNC, { method: "POST" });
}

/** The channels and billing centers the customers master's dropdowns offer. */
export async function getCustomerFilterOptions(): Promise<CustomerFilterOptions> {
  return apiFetch<CustomerFilterOptions>("/commercial/customers/options");
}

const productPath = (sku: string) => `/commercial/products/${encodeURIComponent(sku)}`;

export async function getProduct(sku: string): Promise<CommercialProduct> {
  return apiFetch<CommercialProduct>(productPath(sku));
}

/** Managers only (403 otherwise); 422 names the field that was rejected. */
export async function updateProduct(sku: string, patch: ProductPatch): Promise<CommercialProduct> {
  return apiFetch<CommercialProduct>(productPath(sku), { method: "PATCH", body: patch });
}

/** Sets every margin of one product by hand. Managers only (403); 422 carries a readable `detail`. */
export async function setProductMargins(sku: string, margins: ProductMarginsInput): Promise<CommercialProduct> {
  return apiFetch<CommercialProduct>(`${productPath(sku)}/margins`, { method: "PUT", body: margins });
}

/** The margin sheet as an .xlsx: every product with its margins, or the headers alone. */
export async function downloadMarginTemplate(withData: boolean): Promise<void> {
  return apiDownload("/commercial/products/margins/template", {
    // The query builder drops a boolean false, so the flag travels as text.
    query: { with_data: withData ? "true" : "false" },
    fallbackName: withData ? "margenes-productos.xlsx" : "plantilla-margenes.xlsx",
  });
}

const INCREASES = "/commercial/price-increases";

/** The price increase history, the latest first, with the counts of the filter. */
export async function listPriceIncreases({
  q,
  supplier,
  status,
  pending,
  sku,
  co,
  installation,
  page,
  size,
}: PriceIncreaseParams): Promise<PriceIncreasePage> {
  return apiFetch<PriceIncreasePage>(INCREASES, {
    query: {
      q: q || undefined,
      supplier: supplier || undefined,
      co: co || undefined,
      installation: installation || undefined,
      status: status || undefined,
      pending: pending ? "true" : undefined,
      sku,
      page,
      size,
    },
  });
}

/** The suppliers with references in the history and the months with increases. */
export async function getPriceIncreaseOptions(): Promise<IncreaseFilterOptions> {
  return apiFetch<IncreaseFilterOptions>(`${INCREASES}/options`);
}

/** First and last day of a "YYYY-MM" month. */
export function monthDays(month: string): { since: string; until: string } {
  const [year, number] = month.split("-").map(Number);
  const last = new Date(year, number, 0).getDate();
  return { since: `${month}-01`, until: `${month}-${String(last).padStart(2, "0")}` };
}

/** How much each reference moved in a period, with the period's figures and counts by movement. */
export async function getPriceIncreaseAnalysis({
  window,
  movement,
  q,
  supplier,
  co,
  installation,
  sort,
  order,
  page,
  size,
}: AnalysisParams): Promise<AnalysisPage> {
  const period =
    window.kind === "preset"
      ? { period: window.period }
      : window.kind === "month"
        ? monthDays(window.month)
        : { since: window.from, until: window.to };
  return apiFetch<AnalysisPage>(`${INCREASES}/analysis`, {
    query: {
      ...period,
      movement: movement || undefined,
      q: q || undefined,
      supplier: supplier || undefined,
      co: co || undefined,
      installation: installation || undefined,
      sort,
      order,
      page,
      size,
    },
  });
}

/**
 * The area's «Acumulado Alza Precios» workbook, kept in a sheet of its own:
 * upserted by reference, increase date and notification date. Without
 * `apply` it only reads and reports. Managers only.
 */
export async function uploadPriceIncreases(file: File, apply: boolean): Promise<PriceIncreaseReport> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<PriceIncreaseReport>(`${INCREASES}/upload`, {
    method: "POST",
    query: { apply: apply ? "true" : "false" },
    body,
  });
}

/** The history of the filters in the workbook's own format, to edit in the sheet and upload again. */
export async function exportPriceIncreases(filters: PriceIncreaseFilters): Promise<void> {
  return apiDownload(`${INCREASES}/export`, {
    query: {
      q: filters.q || undefined,
      supplier: filters.supplier || undefined,
      status: filters.status || undefined,
      pending: filters.pending ? "true" : undefined,
      co: filters.co || undefined,
      installation: filters.installation || undefined,
    },
    fallbackName: "Acumulado Alza Precios.xlsx",
  });
}

/**
 * Marks pending increases as loaded in SIESA on `day` without a load or a
 * file: to catch up with what was loaded outside the platform. Increases in an
 * open load are left out (`skipped`).
 */
export async function markPriceIncreasesLoaded(selection: SiesaLoadSelection, day: string): Promise<{ updated: number; skipped: number }> {
  return apiFetch<{ updated: number; skipped: number }>(`${INCREASES}/system-date`, {
    method: "POST",
    body: { ...selection, system_updated_on: day },
  });
}

const LOADS = `${INCREASES}/siesa-loads`;
const loadPath = (id: string) => `${LOADS}/${encodeURIComponent(id)}`;

/**
 * The selection as SIESA supplier quotations: what goes and what is left out,
 * and why. With `apply` the load is stored (managers only) and its files can
 * be downloaded.
 */
export async function generateSiesaLoad(source: SiesaLoadSource, apply: boolean): Promise<SiesaLoadResult> {
  const query = { apply: apply ? "true" : "false" };
  // From the analysis: the pending increases of the references picked there, same answer as the history's.
  if ("analysis" in source) return apiFetch<SiesaLoadResult>(`${INCREASES}/analysis/siesa-loads`, { method: "POST", query, body: source.analysis });
  return apiFetch<SiesaLoadResult>(LOADS, { method: "POST", query: { apply: apply ? "true" : undefined }, body: source });
}

/**
 * «Comunicado Alza de precios proveedor» for references of the analysis: the latest increase of
 * each in the period, one row per region. With `addIncrement` the prices add the Generales lists'
 * cost increment. 422 when none of them has an increase in the period.
 */
export async function generateAnalysisNotice(
  selection: AnalysisSelection,
  addIncrement: boolean
): Promise<{ blob: Blob; filename: string | null; rows: number; pending: number; increment: string | null }> {
  const { blob, filename, headers } = await apiBlob(`${INCREASES}/analysis/notice`, undefined, { body: { ...selection, add_cost_increment: addIncrement } });
  return {
    blob,
    filename,
    rows: Number(headers.get("X-Notice-Rows") ?? 0),
    pending: Number(headers.get("X-Notice-Pending") ?? 0),
    increment: headers.get("X-Notice-Increment"),
  };
}

/** The loads, the latest first, with the counts by status. */
export async function listSiesaLoads(params: { status: SiesaLoadStatus | ""; page: number; size: number }): Promise<SiesaLoadPage> {
  return apiFetch<SiesaLoadPage>(LOADS, { query: { status: params.status || undefined, page: params.page, size: params.size } });
}

export async function getSiesaLoad(id: string): Promise<SiesaLoadDetail> {
  return apiFetch<SiesaLoadDetail>(loadPath(id));
}

/** `txt`: the Impodatos 0212 file for SIESA; `xlsx`: the area's «IncrementoCostos Entradas» workbook. */
export async function downloadSiesaLoadFile(id: string, number: number, kind: "txt" | "xlsx"): Promise<void> {
  return apiDownload(`${loadPath(id)}/file`, { query: { kind }, fallbackName: `IncrementoCostos Entradas L${number}.${kind}` });
}

/** Its increases take `loadedOn` as their SIESA date and stop being pending. 409 once confirmed or voided. */
export async function confirmSiesaLoad(id: string, loadedOn: string): Promise<SiesaLoadDetail> {
  return apiFetch<SiesaLoadDetail>(`${loadPath(id)}/confirm`, { method: "POST", body: { loaded_on: loadedOn } });
}

/** A load that was not loaded: its increases are free for another one. */
export async function voidSiesaLoad(id: string): Promise<SiesaLoadDetail> {
  return apiFetch<SiesaLoadDetail>(`${loadPath(id)}/void`, { method: "POST" });
}

/** The day SIESA got the increase; null marks it pending again (the quoter compares it). */
export async function setPriceIncreaseDate(id: string, day: string | null): Promise<PriceIncrease> {
  return apiFetch<PriceIncrease>(`${INCREASES}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { system_updated_on: day },
  });
}

/**
 * Sends a margin file. Without `apply` it only simulates and reports; with it
 * the same file is applied. 422 carries a Spanish `detail` when the file is no use.
 */
export async function uploadMargins(file: File, apply: boolean): Promise<MarginReport> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<MarginReport>("/commercial/products/margins", {
    method: "POST",
    query: { apply: apply ? "true" : "false" },
    body,
  });
}
