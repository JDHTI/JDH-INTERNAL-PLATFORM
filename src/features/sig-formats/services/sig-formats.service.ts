import { apiDownload, apiFetch } from "@/shared/lib/api-client";

import type {
  FileLink,
  Format,
  FormatSummary,
  ImportPreview,
  ImportRecord,
  ImportResult,
  Indicator,
  IndicatorFilters,
  Inspection,
  InspectionFile,
  InspectionFilters,
  InspectionPage,
  InspectionRequest,
} from "../types/sig-formats.types";

const BASE = "/formats";
const format = (slug: string) => `${BASE}/${encodeURIComponent(slug)}`;
const inspection = (id: string) => `${BASE}/inspections/${encodeURIComponent(id)}`;

export const PAGE_SIZE = 20;

/**
 * The active formats of an area's menu, in its order; 403 without access to the area. The area
 * always goes: without it an administrator gets SST's and Ambiental's in one list.
 */
export function listFormats(area: string): Promise<FormatSummary[]> {
  return apiFetch<FormatSummary[]>(BASE, { query: { area } });
}

/** The active sites, offered for a `site` field. */
export function listFormatSites(): Promise<string[]> {
  return apiFetch<string[]>(`${BASE}/sites`);
}

/** By slug or by code, with the current definition and every version. */
export function getFormat(slug: string): Promise<Format> {
  return apiFetch<Format>(format(slug));
}

function filterQuery(filters: InspectionFilters) {
  return {
    date_from: filters.date_from,
    date_to: filters.date_to,
    site: filters.site.trim() || undefined,
    q: filters.q.trim() || undefined,
    source: filters.source || undefined,
    include_void: filters.include_void || undefined,
    only_with_findings: filters.only_with_findings || undefined,
    page: filters.page,
    size: PAGE_SIZE,
  };
}

/** One format's inspections, or every format's of the area when `slug` is null; latest inspected first. */
export function listInspections(area: string, slug: string | null, filters: InspectionFilters): Promise<InspectionPage> {
  if (slug === null) return apiFetch<InspectionPage>(`${BASE}/inspections`, { query: { area, ...filterQuery(filters) } });
  return apiFetch<InspectionPage>(`${format(slug)}/inspections`, { query: filterQuery(filters) });
}

/** Registered with the current version; 422 lists every problem in one message. */
export function registerInspection(slug: string, body: InspectionRequest): Promise<Inspection> {
  return apiFetch<Inspection>(`${format(slug)}/inspections`, { method: "POST", body });
}

export function getInspection(id: string): Promise<Inspection> {
  return apiFetch<Inspection>(inspection(id));
}

/** The inspection written on the original sheet of its version. */
export function downloadInspectionWorkbook(id: string, consecutive: string): Promise<void> {
  return apiDownload(`${inspection(id)}/workbook`, { fallbackName: `${consecutive}.xlsx` });
}

export function voidInspection(id: string, reason: string): Promise<Inspection> {
  return apiFetch<Inspection>(`${inspection(id)}/void`, { method: "POST", body: { reason } });
}

export function attachInspectionFile(id: string, file: File): Promise<InspectionFile> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<InspectionFile>(`${inspection(id)}/files`, { method: "POST", body: form });
}

/** A temporary link; `inline` opens it in the browser instead of downloading it. */
export function getInspectionFileLink(id: string, documentId: string, inline: boolean): Promise<FileLink> {
  return apiFetch<FileLink>(`${inspection(id)}/files/${encodeURIComponent(documentId)}/link`, {
    query: { inline },
  });
}

export function detachInspectionFile(id: string, documentId: string): Promise<void> {
  return apiFetch<void>(`${inspection(id)}/files/${encodeURIComponent(documentId)}`, { method: "DELETE" });
}

/** The empty original sheet of a version (the current one when absent). */
export function downloadFormatTemplate(slug: string, code: string, version?: string): Promise<void> {
  return apiDownload(`${format(slug)}/template`, {
    query: { version },
    fallbackName: `${code}${version ? ` v${version}` : ""}.xlsx`,
  });
}

/** Keeps another original for a version in the document manager; exports use it from then on. */
export function uploadFormatTemplate(slug: string, file: File, version?: string): Promise<unknown> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch(`${format(slug)}/template`, { method: "PUT", query: { version }, body: form });
}

const indicatorQuery = (filters: IndicatorFilters) => ({
  date_from: filters.date_from,
  date_to: filters.date_to,
  site: filters.site || undefined,
});

/** Computed out of its source formats when asked; without dates, the year so far. */
export function getIndicator(slug: string, filters: IndicatorFilters): Promise<Indicator> {
  return apiFetch<Indicator>(`${format(slug)}/indicator`, { query: indicatorQuery(filters) });
}

/** On the original sheet; 422 when the period does not fit in its rows. */
export function downloadIndicatorWorkbook(slug: string, code: string, filters: IndicatorFilters): Promise<void> {
  return apiDownload(`${format(slug)}/indicator/workbook`, { query: indicatorQuery(filters), fallbackName: `${code}.xlsx` });
}

function importForm(file: File, fallbackDate: string) {
  const form = new FormData();
  form.append("file", file);
  if (fallbackDate) form.append("fallback_date", fallbackDate);
  return form;
}

/** Reads a historical workbook without saving anything. */
export function previewImport(slug: string, file: File, fallbackDate: string): Promise<ImportPreview> {
  return apiFetch<ImportPreview>(`${format(slug)}/imports/preview`, {
    method: "POST",
    body: importForm(file, fallbackDate),
  });
}

/** Loads it: 201 with the inspections created; 409 when the same file was already loaded. */
export function runImport(slug: string, file: File, fallbackDate: string): Promise<ImportResult> {
  return apiFetch<ImportResult>(`${format(slug)}/imports`, { method: "POST", body: importForm(file, fallbackDate) });
}

export function listImports(slug: string): Promise<ImportRecord[]> {
  return apiFetch<ImportRecord[]>(`${format(slug)}/imports`);
}
