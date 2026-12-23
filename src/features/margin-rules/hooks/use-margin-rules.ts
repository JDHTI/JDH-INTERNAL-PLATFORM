"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { commercialMasterKeys } from "@/features/commercial-masters/hooks/use-commercial-masters";
import { ApiError } from "@/shared/lib/api-client";

import {
  activateMarginRules,
  createException,
  deleteException,
  downloadSupplierTemplate,
  getMarginRules,
  getMarginRulesPermissions,
  getScopeOptions,
  importSuppliers,
  recomputeMargins,
  saveSkuExceptions,
  saveSupplier,
  updateException,
} from "../services/margin-rules.service";
import type { ExceptionInput, MarginScope, SkuExceptionsInput, SupplierInput } from "../types/margin-rules.types";

export const marginRulesKeys = {
  all: ["margin-rules"] as const,
  permissions: () => [...marginRulesKeys.all, "permissions"] as const,
  overview: () => [...marginRulesKeys.all, "overview"] as const,
  options: (scope: MarginScope, supplierCode: string | null) => [...marginRulesKeys.all, "options", scope, supplierCode] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

export function useMarginRulesPermissions() {
  return useQuery({
    queryKey: marginRulesKeys.permissions(),
    queryFn: getMarginRulesPermissions,
    retry: retryTransient,
    staleTime: 5 * 60_000,
  });
}

export function useMarginRules(enabled = true) {
  return useQuery({ queryKey: marginRulesKeys.overview(), queryFn: getMarginRules, retry: retryTransient, enabled });
}

/** A SKU list waits for the supplier: without it the API sends every SKU. */
export function useScopeOptions(scope: MarginScope, supplierCode: string | null) {
  return useQuery({
    queryKey: marginRulesKeys.options(scope, supplierCode),
    queryFn: () => getScopeOptions(scope, supplierCode),
    enabled: scope !== "sku" || supplierCode !== null,
    retry: retryTransient,
    staleTime: 5 * 60_000,
  });
}

/**
 * Every write recomputes, so the overview (history, unconfigured) is read again, and the products
 * master is marked stale: its margins may have changed. Marked only, not refetched, as it is not
 * on screen here.
 */
function useInvalidate() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: commercialMasterKeys.all, refetchType: "none" });
    return client.invalidateQueries({ queryKey: marginRulesKeys.overview() });
  };
}

export function useSaveSupplier() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ code, input }: { code: string; input: SupplierInput }) => saveSupplier(code, input),
    onSettled: invalidate,
  });
}

export function useDownloadSupplierTemplate() {
  return useMutation({ mutationFn: downloadSupplierTemplate });
}

export function useImportSuppliers() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ file, apply }: { file: File; apply: boolean }) => importSuppliers(file, apply),
    onSuccess: (report) => {
      if (report.applied) void invalidate();
    },
  });
}

export function useSaveException() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: ExceptionInput }) => (id ? updateException(id, input) : createException(input)),
    onSettled: invalidate,
  });
}

/** The exceptions of many references: only applying them changes anything. */
export function useSaveSkuExceptions() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ input, apply }: { input: SkuExceptionsInput; apply: boolean }) => saveSkuExceptions(input, apply),
    onSettled: (_report, _error, { apply }) => (apply ? invalidate() : undefined),
  });
}

export function useDeleteException() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: deleteException, onSettled: invalidate });
}

export function useRecompute() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: recomputeMargins, onSuccess: (report) => (report.applied ? invalidate() : undefined) });
}

export function useActivateMarginRules() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: activateMarginRules, onSettled: invalidate });
}
