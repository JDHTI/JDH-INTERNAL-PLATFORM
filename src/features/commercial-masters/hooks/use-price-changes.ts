"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { getPriceChangeOptions, listPriceChangeSites, listPriceChanges } from "../services/price-changes.service";
import type { PriceChangeOptionFilters, PriceChangeParams } from "../types/price-changes.types";

export const priceChangeKeys = {
  all: ["commercial", "price-changes"] as const,
  list: (params: PriceChangeParams) => [...priceChangeKeys.all, "list", params] as const,
  options: (filters: PriceChangeOptionFilters) => [...priceChangeKeys.all, "options", filters] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422].includes(error.status)) && count < 1;

export function usePriceChanges(params: PriceChangeParams) {
  return useQuery({
    queryKey: priceChangeKeys.list(params),
    queryFn: () => listPriceChanges(params),
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}

/** The centers and warehouse groups of the regional filter: a short master, read once an hour. */
export function usePriceChangeSites() {
  return useQuery({
    queryKey: [...priceChangeKeys.all, "sites"] as const,
    queryFn: listPriceChangeSites,
    retry: retryTransient,
    staleTime: 60 * 60_000,
  });
}

/** The dropdowns' options follow the filters; the previous ones stay while the next arrive. */
export function usePriceChangeOptions(filters: PriceChangeOptionFilters) {
  return useQuery({
    queryKey: priceChangeKeys.options(filters),
    queryFn: () => getPriceChangeOptions(filters),
    retry: retryTransient,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}
