"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { getSummary360 } from "../services/summary-360.service";
import type { Summary360Filters } from "../types/summary-360.types";

const STALE = 5 * 60_000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 422, 429, 503].includes(error.status)) && count < 1;

export function useSummary360(filters: Summary360Filters) {
  return useQuery({
    queryKey: ["summary360", filters] as const,
    queryFn: () => getSummary360(filters),
    staleTime: STALE,
    retry: retryTransient,
    placeholderData: keepPreviousData,
  });
}
