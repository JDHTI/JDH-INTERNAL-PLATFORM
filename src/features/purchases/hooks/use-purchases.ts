"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { downloadPending, downloadReceived, getPendingSummary, getReceivedSummary, listPendingLines } from "../services/purchases.service";
import type { MonthRange, PendingBy, PendingLineParams, PurchaseFilters, ReceivedBy } from "../types/purchases.types";

const keys = { all: ["purchases"] as const };
const STALE = 5 * 60_000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422, 429, 503].includes(error.status)) && count < 1;

export function usePendingSummary(filters: PurchaseFilters, q: string, by: PendingBy) {
  return useQuery({
    queryKey: [...keys.all, "pending", "summary", by, q, filters] as const,
    queryFn: () => getPendingSummary(filters, q, by),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function usePendingLines(params: PendingLineParams) {
  return useQuery({
    queryKey: [...keys.all, "pending", "lines", params] as const,
    queryFn: () => listPendingLines(params),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useReceivedSummary(filters: PurchaseFilters, range: MonthRange, by: ReceivedBy) {
  return useQuery({
    queryKey: [...keys.all, "received", "summary", by, range, filters] as const,
    queryFn: () => getReceivedSummary(filters, range, by),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useDownloadPending() {
  return useMutation({ mutationFn: ({ filters, q }: { filters: PurchaseFilters; q: string }) => downloadPending(filters, q) });
}

export function useDownloadReceived() {
  return useMutation({
    mutationFn: ({ filters, range, by }: { filters: PurchaseFilters; range: MonthRange; by: ReceivedBy }) => downloadReceived(filters, range, by),
  });
}
