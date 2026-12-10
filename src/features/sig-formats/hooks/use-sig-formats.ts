"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import {
  attachInspectionFile,
  detachInspectionFile,
  getFormat,
  getFormatPermissions,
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
import type { InspectionFilters, InspectionRequest } from "../types/sig-formats.types";

export const formatKeys = {
  all: ["sig-formats"] as const,
  permissions: () => [...formatKeys.all, "permissions"] as const,
  list: () => [...formatKeys.all, "list"] as const,
  sites: () => [...formatKeys.all, "sites"] as const,
  format: (slug: string) => [...formatKeys.all, "format", slug] as const,
  inspections: () => [...formatKeys.all, "inspections"] as const,
  inspection: (id: string) => [...formatKeys.all, "inspection", id] as const,
  imports: (slug: string) => [...formatKeys.all, "imports", slug] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [400, 401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

export function useFormatPermissions() {
  return useQuery({
    queryKey: formatKeys.permissions(),
    queryFn: getFormatPermissions,
    retry: retryTransient,
    staleTime: 5 * 60_000,
  });
}

/** The menu's formats; the sidebar asks only while the area has the module. */
export function useFormats(enabled = true) {
  return useQuery({ queryKey: formatKeys.list(), queryFn: listFormats, enabled, retry: retryTransient, staleTime: 60_000 });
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

export function useFormat(slug: string) {
  return useQuery({ queryKey: formatKeys.format(slug), queryFn: () => getFormat(slug), retry: retryTransient });
}

/** The previous page stays on screen while a filter or a page loads. */
export function useInspections(slug: string | null, filters: InspectionFilters) {
  return useQuery({
    queryKey: [...formatKeys.inspections(), slug, filters] as const,
    queryFn: () => listInspections(slug, filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useInspection(id: string) {
  return useQuery({ queryKey: formatKeys.inspection(id), queryFn: () => getInspection(id), retry: retryTransient });
}

/** A new inspection changes the lists, the counts of the menu and the format's last date. */
function invalidateActivity(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: formatKeys.inspections() });
  void client.invalidateQueries({ queryKey: formatKeys.list() });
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
