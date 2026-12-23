"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { useQuotationKind } from "../lib/kind";

import {
  addLines,
  addLocalLine,
  answerQuotation,
  applyOptimal,
  assignCustomer,
  checkStock,
  compareCostCenters,
  confirmQuotation,
  correctQuotation,
  createListUpdate,
  createGroupQuotation,
  createQuotation,
  createTemporaryQuotation,
  deleteQuotation,
  finishQuotation,
  getLastSalesStatus,
  getQuotation,
  getQuotationPermissions,
  getQuotationManual,
  getQuotationRules,
  listBillingCenters,
  listQuotationCustomerBranches,
  listQuotations,
  markAllUploaded,
  markUploaded,
  refreshQuotation,
  removeLine,
  removeLines,
  returnQuotation,
  sendQuotation,
  updateCostCenters,
  updateLines,
  updateOffer,
  uploadListTemplate,
  validateQuotation,
  type QuotationSeed,
} from "../services/quotations.service";
import type {
  ConfirmOptions,
  LineChange,
  LineImport,
  LocalLineInput,
  OfferSettings,
  Quotation,
  QuotationKind,
  QuotationListParams,
  TemporaryQuotationInput,
  ValidateOptions,
  WarehouseGroup,
  WindowMonths,
} from "../types/quotations.types";

export const quotationKeys = {
  all: ["quotations"] as const,
  permissions: (kind: QuotationKind = "cotizacion") => [...quotationKeys.all, "permissions", kind] as const,
  rules: () => [...quotationKeys.all, "rules"] as const,
  lists: () => [...quotationKeys.all, "list"] as const,
  list: (params: QuotationListParams) => [...quotationKeys.lists(), params] as const,
  detail: (id: string) => [...quotationKeys.all, "detail", id] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 409, 422, 429, 503].includes(error.status)) && count < 1;

/** The permissions of the module the page is in (quoter or list updates), or of `kind` when given. */
export function useQuotationPermissions(kind?: QuotationKind) {
  const pageKind = useQuotationKind();
  const which = kind ?? pageKind;
  return useQuery({
    queryKey: quotationKeys.permissions(which),
    queryFn: () => getQuotationPermissions(which),
    staleTime: 5 * 60_000,
    retry: retryTransient,
  });
}

/** Starts a list update from a customer's list or a list chosen by code or name, in the page's module. */
export function useCreateListUpdate() {
  const store = useStoreQuotation();
  const kind = useQuotationKind();
  return useMutation({
    mutationFn: (input: { customer_nit: string } | { price_list_id: string }) =>
      createListUpdate({ ...input, kind: kind === "principal" ? "principal" : "lista" }),
    onSuccess: store,
  });
}

export function useQuotationRules(enabled = true) {
  return useQuery({
    queryKey: quotationKeys.rules(),
    queryFn: getQuotationRules,
    enabled,
    staleTime: 10 * 60_000,
    retry: retryTransient,
  });
}

/** The operating manual: what Comercial reads instead of the rules. */
export function useQuotationManual(enabled = true) {
  return useQuery({
    queryKey: [...quotationKeys.all, "manual"] as const,
    queryFn: getQuotationManual,
    enabled,
    staleTime: 60 * 60_000,
    retry: retryTransient,
  });
}

/**
 * Whether the person reads the calculation rules (BI) or the manual
 * (Comercial). An API older than the split says nothing: the rules, as before.
 */
export function useSeesQuotationRules(): boolean | undefined {
  const permissions = useQuotationPermissions();
  if (permissions.isPending) return undefined;
  return permissions.data?.can_see_rules !== false;
}

export function useQuotations(params: QuotationListParams) {
  return useQuery({
    queryKey: quotationKeys.list(params),
    queryFn: () => listQuotations(params),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useQuotation(id: string) {
  return useQuery({
    queryKey: quotationKeys.detail(id),
    queryFn: () => getQuotation(id),
    retry: retryTransient,
  });
}

/** The notice the API clears by itself once the DWH answers: it retries the read in the background. */
const LAST_SALES_WARNING = "ultima_venta_no_leida";
const LAST_SALES_POLL_MS = 20_000;
/** A safety cap: the API's five attempts take about 8 minutes, 21 at worst. */
const LAST_SALES_POLL_FOR_MS = 25 * 60_000;

/**
 * While the last sales are missing, asks the API's cheap status every 20 s (only with the tab
 * visible). Once they are read, the quotation is fetched once: the notice and the last sales of
 * each line update with no reload. The API's fill keeps the version, so nobody typing gets a 409.
 * It stops when read, when the API gave up (not read, not retrying), or at the cap.
 */
export function useLastSalesRetry(quotation: Quotation) {
  const client = useQueryClient();
  const waiting = quotation.warnings.some((warning) => warning.code === LAST_SALES_WARNING);
  const [since] = useState(() => Date.now());
  const status = useQuery({
    queryKey: [...quotationKeys.detail(quotation.id), "last-sales"] as const,
    queryFn: () => getLastSalesStatus(quotation.id),
    enabled: waiting,
    retry: retryTransient,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data && (data.read || !data.retrying)) return false;
      return Date.now() - since < LAST_SALES_POLL_FOR_MS ? LAST_SALES_POLL_MS : false;
    },
  });
  const read = status.data?.read === true;
  useEffect(() => {
    if (waiting && read) void client.invalidateQueries({ queryKey: quotationKeys.detail(quotation.id), exact: true });
  }, [waiting, read, client, quotation.id]);
}

/**
 * Every write answers with the whole quotation, so the detail cache takes it
 * as is and only the lists (counts, status, updated_at) are refetched.
 */
function useStoreQuotation() {
  const client = useQueryClient();
  return (quotation: Quotation) => {
    // A refetch in flight (the DWH polling, a focus) started before this write would land after it with older lines.
    void client.cancelQueries({ queryKey: quotationKeys.detail(quotation.id) });
    client.setQueryData(quotationKeys.detail(quotation.id), quotation);
    void client.invalidateQueries({ queryKey: quotationKeys.lists() });
  };
}

/** An existing customer (from SIESA) or a temporary one registered on the quotation. */
export function useCreateQuotation() {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: (
      input:
        | { kind: "existing"; customerNit: string; branchId: string | null; windowMonths: WindowMonths; empty: boolean; seed: QuotationSeed | null }
        | { kind: "group"; businessGroup: string; windowMonths: WindowMonths; empty: boolean; seed: QuotationSeed | null }
        | ({ kind: "temporary"; seed: QuotationSeed | null } & TemporaryQuotationInput)
    ) =>
      input.kind === "existing"
        ? createQuotation(input.customerNit, input.windowMonths, input.empty, input.branchId, input.seed)
        : input.kind === "group"
          ? createGroupQuotation(input.businessGroup, input.windowMonths, input.empty, input.seed)
          : createTemporaryQuotation({ temporary_customer: input.temporary_customer, billing_center_code: input.billing_center_code }, input.seed),
    onSuccess: store,
  });
}

/** The branches of the customer being quoted; asked only for one with more than one active. */
export function useQuotationCustomerBranches(nit: string | null) {
  return useQuery({
    queryKey: [...quotationKeys.all, "customer-branches", nit] as const,
    queryFn: () => listQuotationCustomerBranches(nit ?? ""),
    enabled: nit !== null,
    staleTime: 5 * 60_000,
    retry: retryTransient,
  });
}

export function useBillingCenters() {
  return useQuery({
    queryKey: [...quotationKeys.all, "billing-centers"] as const,
    queryFn: listBillingCenters,
    staleTime: 30 * 60_000,
    retry: retryTransient,
  });
}

/**
 * Which of the ticked centers costs the most for this quotation's references,
 * while two or more are ticked, counting only the ticked warehouse groups.
 * Keyed by the version: a priced line changes it.
 */
export function useCostCentersComparison(id: string, version: number, codes: string[], groups: WarehouseGroup[]) {
  const sorted = [...codes].sort();
  const keys = groups.map((group) => `${group.center_code}:${group.classification}`).sort();
  return useQuery({
    queryKey: [...quotationKeys.all, "compare-centers", id, version, sorted.join(","), keys.join(",")] as const,
    queryFn: () => compareCostCenters(id, sorted, groups),
    enabled: sorted.length > 1,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useUpdateCostCenters(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, codes, groups }: { version: number; codes: string[]; groups: WarehouseGroup[] }) =>
      updateCostCenters(id, version, codes, groups),
    onSuccess: store,
  });
}

export function useMarkUploaded(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: (version: number) => markUploaded(id, version),
    onSuccess: store,
  });
}

/**
 * The updates of one combined file, all or none. A 409 marks none: what waits is read again, so
 * the file is downloaded again from what is really there.
 */
export function useMarkAllUploaded() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (items: { id: string; version: number }[]) => markAllUploaded(items),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: quotationKeys.lists() });
      void client.invalidateQueries({ queryKey: [...quotationKeys.all, "detail"] });
    },
    onError: (failure) => {
      if (failure instanceof ApiError && failure.status === 409) void client.invalidateQueries({ queryKey: quotationKeys.lists() });
    },
  });
}

export function useUpdateOffer(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, settings }: { version: number; settings: OfferSettings }) => updateOffer(id, version, settings),
    onSuccess: store,
  });
}

export function useUpdateLines(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, lines }: { version: number; lines: LineChange[] }) => updateLines(id, version, lines),
    onSuccess: store,
  });
}

export function useAddLines(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    // The answer is the whole quotation: it goes to the cache as is, with no GET after it.
    mutationFn: ({ version, ...input }: { version: number } & LineImport) => addLines(id, version, input),
    onSuccess: store,
  });
}

/** API #229: the stock of what is about to be added; nothing is cached, it is asked at each add. */
export function useStockCheck(id: string) {
  return useMutation({ mutationFn: (skus: string[]) => checkStock(id, skus) });
}

/** The unpriced references take their optimal price; the answer goes to the cache like any write. */
export function useApplyOptimal(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: (version: number) => applyOptimal(id, version),
    onSuccess: store,
  });
}

export function useAddLocalLine(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, input }: { version: number; input: LocalLineInput }) => addLocalLine(id, version, input),
    onSuccess: store,
  });
}

export function useRemoveLine(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, sku }: { version: number; sku: string }) => removeLine(id, sku, version),
    onSuccess: store,
  });
}

export function useRemoveLines(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, skus }: { version: number; skus: string[] }) => removeLines(id, version, skus),
    onSuccess: store,
  });
}

/** Previews or applies a list template; an applied one stores the update it returns. */
export function useListTemplateUpload(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ file, version, apply }: { file: File; version: number; apply: boolean }) =>
      uploadListTemplate(id, file, version, apply),
    onSuccess: (result) => {
      if (result.quotation) store(result.quotation);
    },
  });
}

export function useRefreshQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: (version: number) => refreshQuotation(id, version),
    onSuccess: store,
  });
}

export function useConfirmQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, options }: { version: number; options: ConfirmOptions }) => confirmQuotation(id, version, options),
    onSuccess: store,
  });
}

export function useAssignCustomer(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, nit, branchId }: { version: number; nit: string; branchId: string | null }) =>
      assignCustomer(id, version, nit, branchId),
    onSuccess: store,
  });
}

export function useSendQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: (version: number) => sendQuotation(id, version),
    onSuccess: store,
  });
}

export function useAnswerQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, answer, note }: { version: number; answer: "aceptada" | "rechazada"; note: string | null }) =>
      answerQuotation(id, version, answer, note),
    onSuccess: store,
  });
}

export function useCorrectQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: (version: number) => correctQuotation(id, version),
    onSuccess: store,
  });
}

export function useFinishQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, note }: { version: number; note: string | null }) => finishQuotation(id, version, note),
    onSuccess: store,
  });
}

export function useReturnQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, note }: { version: number; note: string }) => returnQuotation(id, version, note),
    onSuccess: store,
  });
}

export function useValidateQuotation(id: string) {
  const store = useStoreQuotation();
  return useMutation({
    mutationFn: ({ version, options }: { version: number; options: ValidateOptions }) => validateQuotation(id, version, options),
    onSuccess: store,
  });
}

/**
 * Only the lists are refreshed: refetching the deleted quotation would answer
 * 404 and swap its page for an error while the caller is leaving it.
 */
export function useDeleteQuotation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteQuotation(id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: quotationKeys.lists() });
    },
  });
}
