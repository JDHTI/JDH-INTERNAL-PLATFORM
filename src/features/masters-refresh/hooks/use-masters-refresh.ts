"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { getMastersRefresh, getMastersRefreshPermissions, runMastersRefresh } from "../services/masters-refresh.service";
import type { MasterKey } from "../types/masters-refresh.types";

export const mastersRefreshKeys = {
  all: ["masters-refresh"] as const,
  permissions: () => [...mastersRefreshKeys.all, "permissions"] as const,
  overview: () => [...mastersRefreshKeys.all, "overview"] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404].includes(error.status)) && count < 1;

/** While a refresh is in course. */
const LIVE_MS = 15_000;

export function useMastersRefreshPermissions() {
  return useQuery({
    queryKey: mastersRefreshKeys.permissions(),
    queryFn: getMastersRefreshPermissions,
    staleTime: 5 * 60_000,
    retry: retryTransient,
  });
}

/** Asks again every 15 s while a master has a refresh in course, so its phase moves on screen. */
export function useMastersRefresh() {
  return useQuery({
    queryKey: mastersRefreshKeys.overview(),
    queryFn: () => getMastersRefresh(20),
    retry: retryTransient,
    refetchInterval: (query) => (query.state.data?.masters.some((card) => card.current !== null) ? LIVE_MS : false),
  });
}

export function useRunMastersRefresh() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (masters: MasterKey[]) => runMastersRefresh(masters),
    onSettled: () => client.invalidateQueries({ queryKey: mastersRefreshKeys.overview() }),
  });
}
