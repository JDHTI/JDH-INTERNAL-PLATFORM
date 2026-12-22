"use client";

import { useEffect, useRef } from "react";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

/** What every background copy from the DWH answers, whatever it copies. */
export interface SyncRunBase {
  id: string;
  status: "queued" | "running" | "success" | "partial" | "failed";
  /** `manual` from a button; `dwh`, `scheduled` or `startup` when it ran by itself. */
  trigger: string;
  triggered_by: string | null;
  finished_at: string | null;
  error: string | null;
}

export const isSyncing = (status: SyncRunBase["status"] | undefined) => status === "queued" || status === "running";

const POLL_MS = 5000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [400, 401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

/**
 * The latest run of a copy, read again every 5 seconds while it is queued or running, whoever
 * started it. When it ends, what it may have changed (`refreshes`, a stable list) is read again.
 */
export function useSyncRun<T extends SyncRunBase>({
  queryKey,
  queryFn,
  refreshes,
}: {
  queryKey: QueryKey;
  queryFn: () => Promise<T | null>;
  refreshes: readonly QueryKey[];
}) {
  const client = useQueryClient();
  const wasSyncing = useRef(false);
  const query = useQuery({
    queryKey,
    queryFn,
    retry: retryTransient,
    refetchInterval: (current) => (isSyncing(current.state.data?.status) ? POLL_MS : false),
  });
  const now = isSyncing(query.data?.status);
  useEffect(() => {
    if (wasSyncing.current && !now) for (const key of refreshes) void client.invalidateQueries({ queryKey: key });
    wasSyncing.current = now;
  }, [now, client, refreshes]);
  return query;
}
