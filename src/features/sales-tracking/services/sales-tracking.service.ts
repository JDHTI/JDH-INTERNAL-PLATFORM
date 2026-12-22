import type { BudgetPeriod, Period } from "@/features/commercial-budget/types/commercial-budget.types";
import { apiFetch } from "@/shared/lib/api-client";

import type {
  FieldValue,
  LevelPage,
  LevelRequest,
  OptionsRequest,
  TrackingField,
  TrackingFilters,
  TrackingPermissions,
  TrackingSummary,
} from "../types/sales-tracking.types";

/** Its own endpoints: the budget's answer 403 to a rep without `presupuesto-comercial`. */
const BASE = "/sales-tracking";
const month = (period: Period) => `${BASE}/${encodeURIComponent(period)}`;

export function getTrackingPermissions(): Promise<TrackingPermissions> {
  return apiFetch<TrackingPermissions>(`${BASE}/permissions`);
}

export function listTrackingFields(): Promise<TrackingField[]> {
  return apiFetch<TrackingField[]>(`${BASE}/fields`);
}

/** The budget's months, the newest first. */
export function listTrackingPeriods(): Promise<BudgetPeriod[]> {
  return apiFetch<BudgetPeriod[]>(`${BASE}/periods`);
}

export function getTrackingSummary(period: Period, reps: TrackingFilters, signal?: AbortSignal): Promise<TrackingSummary> {
  return apiFetch<TrackingSummary>(`${month(period)}/summary`, {
    query: { salesperson: reps.vendedor, team: reps.equipo, regional: reps.regional },
    signal,
  });
}

/** The rows of one level. 422 with a repeated or unknown field, or a path as long as the levels. */
export function queryLevel(period: Period, body: LevelRequest, signal?: AbortSignal): Promise<LevelPage> {
  return apiFetch<LevelPage>(`${month(period)}/query`, { method: "POST", body, signal });
}

/** The values of a field, the ones that sold most first; its own filter is left out. */
export function listFieldValues(period: Period, body: OptionsRequest, signal?: AbortSignal): Promise<FieldValue[]> {
  return apiFetch<FieldValue[]>(`${month(period)}/options`, { method: "POST", body, signal });
}
