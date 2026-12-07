"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { downloadSalesBreakdown, getSalesBreakdown, getSalesSummary } from "../services/sales.service";
import type { BreakdownParams, Grain, SalesFilters } from "../types/sales.types";

const keys = { all: ["sales"] as const };
const STALE = 5 * 60_000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422, 429, 503].includes(error.status)) && count < 1;

export function useSalesSummary(filters: SalesFilters, grain: Grain) {
  return useQuery({
    queryKey: [...keys.all, "summary", grain, filters] as const,
    queryFn: () => getSalesSummary(filters, grain),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useSalesBreakdown(filters: SalesFilters, params: BreakdownParams) {
  return useQuery({
    queryKey: [...keys.all, "breakdown", params, filters] as const,
    queryFn: () => getSalesBreakdown(filters, params),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useDownloadSalesBreakdown() {
  return useMutation({
    mutationFn: ({ filters, params }: { filters: SalesFilters; params: Omit<BreakdownParams, "page" | "size"> }) => downloadSalesBreakdown(filters, params),
  });
}
