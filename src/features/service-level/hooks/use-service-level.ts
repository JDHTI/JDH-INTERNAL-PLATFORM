"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import {
  createReason,
  downloadLinesReport,
  getBreakdown,
  getClassStatus,
  getDashboard,
  getLinesReport,
  getPareto,
  getReasonUpload,
  getServiceLevelOptions,
  getServiceLevelPermissions,
  listLines,
  listLinesReports,
  listReasonUploads,
  listReasons,
  recomputeClasses,
  setLineReason,
  setLinesReason,
  startLinesReport,
  updateReason,
  uploadReasons,
} from "../services/service-level.service";
import type { BreakdownParams, LineParams, ParetoKind, ServiceLevelFilters, ServiceLevelReason } from "../types/service-level.types";

const keys = {
  all: ["service-level"] as const,
  permissions: () => [...keys.all, "permissions"] as const,
  reasons: () => [...keys.all, "reasons"] as const,
  data: () => [...keys.all, "data"] as const,
  // Outside `data`: refreshing the data after an upload must not refetch the uploads.
  uploads: () => [...keys.all, "uploads"] as const,
  reports: () => [...keys.all, "reports"] as const,
};

/** Asking for the Excel answers at once with the report «procesando»; `useLinesReport` follows it. */
export function useStartLinesReport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ filters, pending }: { filters: ServiceLevelFilters; pending: boolean }) => startLinesReport(filters, pending),
    onSuccess: (report) => {
      client.setQueryData([...keys.reports(), report.id], report);
      return client.invalidateQueries({ queryKey: keys.reports(), exact: true });
    },
  });
}

/** One report, polled every 4 s while it is written, for up to ten minutes. */
export function useLinesReport(id: string | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [...keys.reports(), id ?? ""] as const,
    queryFn: async () => {
      const report = await getLinesReport(id!);
      if (report.status !== "procesando") void client.invalidateQueries({ queryKey: keys.reports(), exact: true });
      return report;
    },
    enabled: id !== null,
    refetchInterval: (query) => {
      const report = query.state.data;
      return report?.status === "procesando" && Date.now() - Date.parse(report.created_at) < MAX_FOLLOW_MS ? 4000 : false;
    },
    retry: retryTransient,
  });
}

export function useLinesReports(enabled: boolean) {
  return useQuery({ queryKey: keys.reports(), queryFn: listLinesReports, enabled, retry: retryTransient });
}

export function useDownloadLinesReport() {
  return useMutation({ mutationFn: downloadLinesReport });
}

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422, 429].includes(error.status)) && count < 1;

export function useServiceLevelPermissions() {
  return useQuery({
    queryKey: keys.permissions(),
    queryFn: getServiceLevelPermissions,
    staleTime: 5 * 60_000,
    retry: retryTransient,
  });
}

export function useServiceLevelOptions(since: string, until: string) {
  return useQuery({
    queryKey: [...keys.data(), "options", since, until] as const,
    queryFn: () => getServiceLevelOptions(since, until),
    staleTime: 5 * 60_000,
    retry: retryTransient,
  });
}

/** The reason picker's second line: who answers for it. Module level, so the selection is kept between renders. */
const withResponsible = (reasons: ServiceLevelReason[]) => reasons.map((reason) => ({ ...reason, detail: reason.responsible }));

/** Every reason, switched-off ones included: the picker shows a line's old reason, the catalog lists them all. */
export function useServiceLevelReasons() {
  return useQuery({
    queryKey: keys.reasons(),
    queryFn: () => listReasons(true),
    select: withResponsible,
    staleTime: 10 * 60_000,
    retry: retryTransient,
  });
}

export function useLines(params: LineParams) {
  return useQuery({
    queryKey: [...keys.data(), "lines", params] as const,
    queryFn: () => listLines(params),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

/** A reason moves the KPIs by responsible and the breakdowns: everything read again. */
function useInvalidateData() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: keys.data() });
}

export function useSetLineReason() {
  const invalidate = useInvalidateData();
  return useMutation({
    mutationFn: ({ lineKey, reasonId, note }: { lineKey: string; reasonId: string | null; note: string | null }) =>
      setLineReason(lineKey, reasonId, note),
    onSuccess: invalidate,
  });
}

export function useSetLinesReason() {
  const invalidate = useInvalidateData();
  return useMutation({
    mutationFn: ({ lineKeys, reasonId, note }: { lineKeys: string[]; reasonId: string | null; note: string | null }) =>
      setLinesReason(lineKeys, reasonId, note),
    onSuccess: invalidate,
  });
}

export function useDashboard(filters: ServiceLevelFilters) {
  return useQuery({
    queryKey: [...keys.data(), "dashboard", filters] as const,
    queryFn: () => getDashboard(filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useBreakdown(params: BreakdownParams) {
  return useQuery({
    queryKey: [...keys.data(), "breakdown", params] as const,
    queryFn: () => getBreakdown(params),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function usePareto(kind: ParetoKind, filters: ServiceLevelFilters) {
  return useQuery({
    queryKey: [...keys.data(), "pareto", kind, filters] as const,
    queryFn: () => getPareto(kind, filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useClassStatus() {
  return useQuery({
    queryKey: [...keys.data(), "classes"] as const,
    queryFn: getClassStatus,
    retry: retryTransient,
  });
}

/** New classes change the class filters' results, the Pareto and the board. */
export function useRecomputeClasses() {
  const invalidate = useInvalidateData();
  return useMutation({ mutationFn: recomputeClasses, onSuccess: invalidate });
}

export const MAX_FOLLOW_MS = 10 * 60_000;

/** Applied uploads whose finish already refreshed the data, so a refetch of a finished one does not do it again. */
const refreshedUploads = new Set<string>();

/** Sending the workbook answers at once with the upload «procesando»; `useReasonUpload` follows it. */
export function useUploadReasons() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ file, apply, overwrite }: { file: File; apply: boolean; overwrite: boolean }) => uploadReasons(file, apply, overwrite),
    onSuccess: (upload) => {
      client.setQueryData([...keys.uploads(), upload.id], upload);
      return client.invalidateQueries({ queryKey: keys.uploads(), exact: true });
    },
  });
}

/**
 * One upload, polled every 4 s while the server reads it, for up to ten minutes. When an applied one
 * ends, the lines, the board, the breakdowns and the Pareto read again.
 */
export function useReasonUpload(id: string | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [...keys.uploads(), id ?? ""] as const,
    queryFn: async () => {
      const upload = await getReasonUpload(id!);
      if (upload.status !== "procesando") {
        void client.invalidateQueries({ queryKey: keys.uploads(), exact: true });
        if (upload.status === "terminada" && upload.apply && !refreshedUploads.has(upload.id)) {
          refreshedUploads.add(upload.id);
          void client.invalidateQueries({ queryKey: keys.data() });
        }
      }
      return upload;
    },
    enabled: id !== null,
    // The real workbook takes about two minutes; after ten the dialog stops asking and says where to look.
    refetchInterval: (query) => {
      const upload = query.state.data;
      return upload?.status === "procesando" && Date.now() - Date.parse(upload.created_at) < MAX_FOLLOW_MS ? 4000 : false;
    },
    retry: retryTransient,
  });
}

export function useReasonUploads(enabled: boolean) {
  return useQuery({ queryKey: keys.uploads(), queryFn: listReasonUploads, enabled, retry: retryTransient });
}

/** A renamed reason shows in the lines too, so both the catalog and the data read again. */
function useReasonMutation<T>(mutationFn: (input: T) => Promise<ServiceLevelReason>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all, predicate: (query) => query.queryKey[1] !== "permissions" }),
  });
}

export function useCreateReason() {
  return useReasonMutation(({ name, responsible }: { name: string; responsible: string }) => createReason(name, responsible));
}

export function useUpdateReason() {
  return useReasonMutation(({ id, patch }: { id: string; patch: { name?: string; responsible?: string; is_active?: boolean } }) =>
    updateReason(id, patch)
  );
}
