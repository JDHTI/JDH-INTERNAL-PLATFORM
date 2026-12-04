"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import {
  createSupplierReason,
  deleteLeadTime,
  getSupplierBoard,
  getSupplierBreakdown,
  getSupplierLevelOptions,
  getSupplierLevelPermissions,
  listLeadTimes,
  listSupplierLines,
  listSupplierOrders,
  listSupplierReasons,
  saveLeadTime,
  setLineNote,
  setLinesReason,
  setOrdersReason,
  setOriginalOrder,
  updateSupplierReason,
  uploadLeadTimes,
} from "../services/supplier-service-level.service";
import type { BoardFilters, BreakdownParams, LineParams, OrderParams, ReasonKind, SupplierReason } from "../types/supplier-service-level.types";

const keys = {
  all: ["supplier-service-level"] as const,
  permissions: () => [...keys.all, "permissions"] as const,
  reasons: () => [...keys.all, "reasons"] as const,
  data: () => [...keys.all, "data"] as const,
  leadTimes: () => [...keys.all, "lead-times"] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422, 429].includes(error.status)) && count < 1;

export function useSupplierLevelPermissions() {
  return useQuery({ queryKey: keys.permissions(), queryFn: getSupplierLevelPermissions, staleTime: 5 * 60_000, retry: retryTransient });
}

export function useSupplierLevelOptions(since: string, until: string) {
  return useQuery({
    queryKey: [...keys.data(), "options", since, until] as const,
    queryFn: () => getSupplierLevelOptions(since, until),
    staleTime: 5 * 60_000,
    retry: retryTransient,
  });
}

/** The picker's second line: who answers for it. Module level, so the selection is kept between renders. */
const withResponsible = (reasons: SupplierReason[]) => reasons.map((reason) => ({ ...reason, detail: reason.responsible }));

/** Both catalogs, switched-off reasons included: a line shows its old reason, the catalog lists them all. */
export function useSupplierReasons() {
  return useQuery({
    queryKey: keys.reasons(),
    queryFn: () => listSupplierReasons(null, true),
    select: withResponsible,
    staleTime: 10 * 60_000,
    retry: retryTransient,
  });
}

export function useSupplierLines(params: LineParams, enabled = true) {
  return useQuery({
    queryKey: [...keys.data(), "lines", params] as const,
    queryFn: () => listSupplierLines(params),
    enabled,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useSupplierBoard(filters: BoardFilters) {
  return useQuery({
    queryKey: [...keys.data(), "board", filters] as const,
    queryFn: () => getSupplierBoard(filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useSupplierBreakdown(params: BreakdownParams) {
  return useQuery({
    queryKey: [...keys.data(), "breakdown", params] as const,
    queryFn: () => getSupplierBreakdown(params),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useSupplierOrders(params: OrderParams) {
  return useQuery({
    queryKey: [...keys.data(), "orders", params] as const,
    queryFn: () => listSupplierOrders(params),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

/** Any write moves the KPIs, the lines and the orders: they all read again. */
function useDataMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => client.invalidateQueries({ queryKey: keys.data() }) });
}

export function useSetLinesReason() {
  return useDataMutation(({ kind, lineKeys, reasonId }: { kind: ReasonKind; lineKeys: string[]; reasonId: string | null }) =>
    setLinesReason(kind, lineKeys, reasonId)
  );
}

export function useSetLineNote() {
  return useDataMutation(({ lineKey, note }: { lineKey: string; note: string | null }) => setLineNote(lineKey, note));
}

export function useSetOriginalOrder() {
  return useDataMutation(({ co, document, original }: { co: string; document: string; original: string | null }) =>
    setOriginalOrder(co, document, original)
  );
}

export function useSetOrdersReason() {
  return useDataMutation(({ orders, reasonId }: { orders: { co: string; document: string }[]; reasonId: string | null }) =>
    setOrdersReason(orders, reasonId)
  );
}

/** A renamed reason shows in the lines too: the catalog and the data read again. */
function useReasonMutation<T>(mutationFn: (input: T) => Promise<SupplierReason>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([client.invalidateQueries({ queryKey: keys.reasons() }), client.invalidateQueries({ queryKey: keys.data() })]),
  });
}

export function useCreateSupplierReason() {
  return useReasonMutation(({ kind, name, responsible }: { kind: ReasonKind; name: string; responsible: string }) =>
    createSupplierReason(kind, name, responsible)
  );
}

export function useUpdateSupplierReason() {
  return useReasonMutation(({ id, patch }: { id: string; patch: { name?: string; responsible?: string; is_active?: boolean } }) =>
    updateSupplierReason(id, patch)
  );
}

export function useLeadTimes(params: { co: string; q: string; page: number; size: number }, enabled: boolean) {
  return useQuery({
    queryKey: [...keys.leadTimes(), params] as const,
    queryFn: () => listLeadTimes(params),
    enabled,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

/** A delivery time changes the deadlines, so the lines read again too. */
function useLeadTimeMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([client.invalidateQueries({ queryKey: keys.leadTimes() }), client.invalidateQueries({ queryKey: keys.data() })]),
  });
}

export function useSaveLeadTime() {
  return useLeadTimeMutation(saveLeadTime);
}

export function useDeleteLeadTime() {
  return useLeadTimeMutation(({ co, nit }: { co: string; nit: string }) => deleteLeadTime(co, nit));
}

export function useUploadLeadTimes() {
  return useLeadTimeMutation(({ file, replace }: { file: File; replace: boolean }) => uploadLeadTimes(file, replace));
}
