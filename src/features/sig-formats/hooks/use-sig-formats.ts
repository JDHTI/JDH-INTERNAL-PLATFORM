"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import {
  attachInspectionFile,
  detachInspectionFile,
  getFormat,
  getIndicator,
  getInspection,
  listFormatSites,
  listFormats,
  listImports,
  listInspections,
  previewImport,
  registerInspection,
  runImport,
  uploadFormatTemplate,
  voidInspection,
} from "../services/sig-formats.service";
import type { Format, IndicatorFilters, InspectionFilters, InspectionRequest } from "../types/sig-formats.types";

export const formatKeys = {
  all: ["sig-formats"] as const,
  /** Every area's menu: what an invalidation names. */
  lists: () => [...formatKeys.all, "list"] as const,
  list: (area: string) => [...formatKeys.lists(), area] as const,
  sites: () => [...formatKeys.all, "sites"] as const,
  format: (slug: string) => [...formatKeys.all, "format", slug] as const,
  inspections: () => [...formatKeys.all, "inspections"] as const,
  inspection: (id: string) => [...formatKeys.all, "inspection", id] as const,
  indicators: () => [...formatKeys.all, "indicator"] as const,
  imports: (slug: string) => [...formatKeys.all, "imports", slug] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [400, 401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

/** The formats of an area's menu; null (the area has no Formatos) asks nothing. */
export function useFormats(area: string | null) {
  return useQuery({
    queryKey: formatKeys.list(area ?? ""),
    queryFn: () => listFormats(area ?? ""),
    enabled: area !== null,
    retry: retryTransient,
    staleTime: 60_000,
  });
}

export function useFormatSites(enabled: boolean) {
  return useQuery({
    queryKey: formatKeys.sites(),
    queryFn: listFormatSites,
    enabled,
    retry: retryTransient,
    staleTime: 10 * 60_000,
  });
}

/** Null while the slug is not known yet (an inspection still loading). */
export function useFormat(slug: string | null) {
  return useQuery({
    queryKey: formatKeys.format(slug ?? ""),
    queryFn: () => getFormat(slug ?? ""),
    enabled: slug !== null,
    retry: retryTransient,
  });
}

export type AreaFormat =
  | { status: "pending" }
  | { status: "error"; error: Error; refetch: () => void }
  | { status: "ready"; format: Format };

/**
 * A format opened from an area. One the area's menu does not list is a 404 there, even for an
 * administrator, to whom the API answers any format.
 */
export function useAreaFormat(area: string, slug: string): AreaFormat {
  const menu = useFormats(area);
  const format = useFormat(slug);
  if (menu.isError) return { status: "error", error: menu.error, refetch: () => void menu.refetch() };
  if (menu.isPending) return { status: "pending" };
  if (!menu.data.some((item) => item.slug === slug)) {
    return { status: "error", error: new ApiError(404, "Este formato no es de esta área."), refetch: () => void menu.refetch() };
  }
  if (format.isError) return { status: "error", error: format.error, refetch: () => void format.refetch() };
  if (format.isPending) return { status: "pending" };
  return { status: "ready", format: format.data };
}

/** The previous page stays on screen while a filter or a page loads. */
export function useInspections(area: string, slug: string | null, filters: InspectionFilters) {
  return useQuery({
    queryKey: [...formatKeys.inspections(), area, slug, filters] as const,
    queryFn: () => listInspections(area, slug, filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useInspection(id: string) {
  return useQuery({ queryKey: formatKeys.inspection(id), queryFn: () => getInspection(id), retry: retryTransient });
}

/** The previous period stays on screen while a filter loads. */
export function useIndicator(slug: string, filters: IndicatorFilters) {
  return useQuery({
    queryKey: [...formatKeys.indicators(), slug, filters] as const,
    queryFn: () => getIndicator(slug, filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

/**
 * An inspection registered, voided or loaded changes the lists, the counts of the menu, the
 * format's last date and, when it is a weighing, the indicator computed out of it.
 */
function invalidateActivity(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: formatKeys.indicators() });
  void client.invalidateQueries({ queryKey: formatKeys.inspections() });
  void client.invalidateQueries({ queryKey: formatKeys.lists() });
}

export function useRegisterInspection(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: InspectionRequest) => registerInspection(slug, body),
    onSuccess: (created) => {
      client.setQueryData(formatKeys.inspection(created.id), created);
      invalidateActivity(client);
    },
  });
}

export function useVoidInspection(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => voidInspection(id, reason),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: formatKeys.inspection(id) });
      invalidateActivity(client);
    },
  });
}

export function useAttachFile(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => attachInspectionFile(id, file),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: formatKeys.inspection(id) });
      void client.invalidateQueries({ queryKey: formatKeys.inspections() });
    },
  });
}

export function useDetachFile(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (documentId: string) => detachInspectionFile(id, documentId),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: formatKeys.inspection(id) });
      void client.invalidateQueries({ queryKey: formatKeys.inspections() });
    },
  });
}

export function useImports(slug: string, enabled: boolean) {
  return useQuery({ queryKey: formatKeys.imports(slug), queryFn: () => listImports(slug), enabled, retry: retryTransient });
}

export function usePreviewImport(slug: string) {
  return useMutation({
    mutationFn: ({ file, fallbackDate }: { file: File; fallbackDate: string }) => previewImport(slug, file, fallbackDate),
  });
}

export function useRunImport(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ file, fallbackDate }: { file: File; fallbackDate: string }) => runImport(slug, file, fallbackDate),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: formatKeys.imports(slug) });
      invalidateActivity(client);
    },
  });
}

export function useUploadTemplate(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ file, version }: { file: File; version?: string }) => uploadFormatTemplate(slug, file, version),
    onSettled: () => client.invalidateQueries({ queryKey: formatKeys.format(slug) }),
  });
}
