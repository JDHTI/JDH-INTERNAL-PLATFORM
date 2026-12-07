import { apiFetch } from "@/shared/lib/api-client";

import type { MasterKey, MastersRefreshOverview, MastersRefreshPermissions, RunResult } from "../types/masters-refresh.types";

const BASE = "/masters-refresh";

/** Open to everyone: false instead of a 403. */
export function getMastersRefreshPermissions(): Promise<MastersRefreshPermissions> {
  return apiFetch<MastersRefreshPermissions>(`${BASE}/permissions`);
}

export function getMastersRefresh(history = 20): Promise<MastersRefreshOverview> {
  return apiFetch<MastersRefreshOverview>(BASE, { query: { history } });
}

/**
 * 202 with one outcome per master. The API runs Clientes before Productos and makes Productos
 * wait; 409 when the process is off, 503 when the DWH is not configured or does not answer.
 */
export function runMastersRefresh(masters: MasterKey[]): Promise<RunResult> {
  return apiFetch<RunResult>(`${BASE}/run`, { method: "POST", body: { masters } });
}
