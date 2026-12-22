"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";

import type { Period } from "@/features/commercial-budget/types/commercial-budget.types";

import { MEASURES, type TrackingSort } from "../lib/measures";
import type { TrackingFilters } from "../types/sales-tracking.types";

export const MAX_LEVELS = 3;
export const DEFAULT_LEVELS = ["proveedor", "grupo", "producto"];
export const DEFAULT_SORT: { sort: TrackingSort; descending: boolean } = { sort: "net", descending: true };

export interface TrackingView {
  /** Null opens on the current month. */
  period: Period | null;
  /** One to three different fields, in order. */
  levels: string[];
  filters: TrackingFilters;
  sort: TrackingSort;
  descending: boolean;
}

const FILTER = "f.";
const SORTS = new Set<string>(["label", ...MEASURES.map((item) => item.key)]);

/**
 * `?mes=2026-12&nivel=proveedor&nivel=grupo&orden=margin.asc&f.canal=TAT&f.marca=`. A blank value
 * is «(sin dato)» and stays. What does not read as a view falls back to the default.
 */
function readView(params: URLSearchParams): TrackingView {
  const month = params.get("mes");
  const levels = [...new Set(params.getAll("nivel").filter(Boolean))].slice(0, MAX_LEVELS);
  const filters: TrackingFilters = {};
  for (const [key, value] of params) {
    if (!key.startsWith(FILTER) || key.length === FILTER.length) continue;
    const field = key.slice(FILTER.length);
    filters[field] = [...new Set([...(filters[field] ?? []), value])];
  }
  const [sort, order] = (params.get("orden") ?? "").split(".");
  return {
    period: month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : null,
    levels: levels.length > 0 ? levels : DEFAULT_LEVELS,
    filters,
    ...(SORTS.has(sort) ? { sort: sort as TrackingSort, descending: order !== "asc" } : DEFAULT_SORT),
  };
}

/** Only what differs from the default, so the plain address stays plain. Other parameters stay. */
function writeView(params: URLSearchParams, view: TrackingView): URLSearchParams {
  const next = new URLSearchParams();
  for (const [key, value] of params) {
    if (key !== "mes" && key !== "nivel" && key !== "orden" && !key.startsWith(FILTER)) next.append(key, value);
  }
  if (view.period) next.set("mes", view.period);
  if (view.levels.join() !== DEFAULT_LEVELS.join()) for (const level of view.levels) next.append("nivel", level);
  if (view.sort !== DEFAULT_SORT.sort || view.descending !== DEFAULT_SORT.descending) next.set("orden", `${view.sort}.${view.descending ? "desc" : "asc"}`);
  for (const [field, values] of Object.entries(view.filters)) for (const value of values) next.append(FILTER + field, value);
  return next;
}

/**
 * Month, levels, filters and order live in the URL, so a link opens the same view. The browser's
 * own `replaceState` (Next keeps `useSearchParams` in step with it) changes them without asking
 * the server for the page again. Each change starts from the address as it is now, not from the
 * last render, so two quick ones do not undo each other.
 */
export function useTrackingView(): [TrackingView, (patch: Partial<TrackingView>) => void] {
  const search = useSearchParams().toString();
  const view = useMemo(() => readView(new URLSearchParams(search)), [search]);
  const change = useCallback((patch: Partial<TrackingView>) => {
    const params = new URLSearchParams(window.location.search);
    const query = writeView(params, { ...readView(params), ...patch }).toString();
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }, []);
  return [view, change];
}
