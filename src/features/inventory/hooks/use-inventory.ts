"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { getInventoryOptions, getInventorySummary, listInventoryItems } from "../services/inventory.service";
import type { Breakdown, InventoryFilters, ItemParams } from "../types/inventory.types";

const keys = {
  all: ["inventory"] as const,
};

// The API keeps each answer 10 minutes: asking again sooner reads the same photo.
const STALE = 5 * 60_000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422, 429, 503].includes(error.status)) && count < 1;

export function useInventoryOptions() {
  return useQuery({ queryKey: [...keys.all, "options"] as const, queryFn: getInventoryOptions, staleTime: 30 * 60_000, retry: retryTransient });
}

export function useInventorySummary(filters: InventoryFilters, by: Breakdown) {
  return useQuery({
    queryKey: [...keys.all, "summary", by, filters] as const,
    queryFn: () => getInventorySummary(filters, by),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

export function useInventoryItems(params: ItemParams) {
  return useQuery({
    queryKey: [...keys.all, "items", params] as const,
    queryFn: () => listInventoryItems(params),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}
