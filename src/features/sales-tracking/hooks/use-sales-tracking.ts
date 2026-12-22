"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { budgetKeys } from "@/features/commercial-budget/hooks/use-commercial-budget";
import type { Period } from "@/features/commercial-budget/types/commercial-budget.types";
import { ApiError } from "@/shared/lib/api-client";

import {
  getTrackingPermissions,
  getTrackingSummary,
  listFieldValues,
  listTrackingFields,
  listTrackingPeriods,
  queryLevel,
} from "../services/sales-tracking.service";
import type { ApiSort, TrackingFilters } from "../types/sales-tracking.types";

/**
 * Under the budget's keys on purpose: closing or reopening a month, filling a budget or copying
 * the sales there makes these figures old too.
 */
export const trackingKeys = {
  permissions: () => [...budgetKeys.all, "tracking", "permissions"] as const,
  fields: () => [...budgetKeys.all, "tracking", "fields"] as const,
  periods: () => [...budgetKeys.all, "tracking", "periods"] as const,
  month: (period: Period) => [...budgetKeys.month(period), "tracking"] as const,
};

/** Rows of a level per request. */
const PAGE_SIZE = 100;
/** Values a filter lists before a search. */
export const OPTIONS_LIMIT = 50;
/** The sales are copied once a day; a level already opened does not ask again right away. */
const FRESH = 5 * 60_000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [400, 401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

/** The fields in a fixed order, so the same filters picked in another order are the same query. */
export const filterList = (filters: TrackingFilters) =>
  Object.entries(filters)
    .filter(([, values]) => values.length > 0)
    .map(([field, values]) => ({ field, values }))
    .sort((a, b) => a.field.localeCompare(b.field));

export function useTrackingPermissions() {
  return useQuery({ queryKey: trackingKeys.permissions(), queryFn: getTrackingPermissions, retry: retryTransient, staleTime: FRESH });
}

export function useTrackingFields(enabled: boolean) {
  return useQuery({ queryKey: trackingKeys.fields(), queryFn: listTrackingFields, enabled, retry: retryTransient, staleTime: Infinity });
}

export function useTrackingPeriods(enabled: boolean) {
  return useQuery({ queryKey: trackingKeys.periods(), queryFn: listTrackingPeriods, enabled, retry: retryTransient });
}

/** The filters the budget follows: it is by rep. */
export const REP_FIELDS = ["vendedor", "equipo", "regional"];

export function useTrackingSummary(period: Period, filters: TrackingFilters) {
  const reps: TrackingFilters = Object.fromEntries(REP_FIELDS.map((field) => [field, filters[field] ?? []]));
  return useQuery({
    queryKey: [...trackingKeys.month(period), "summary", reps] as const,
    queryFn: ({ signal }) => getTrackingSummary(period, reps, signal),
    retry: retryTransient,
    staleTime: FRESH,
    placeholderData: keepPreviousData,
  });
}

export interface LevelQuery {
  period: Period;
  levels: string[];
  filters: TrackingFilters;
  sort: ApiSort;
  descending: boolean;
}

/**
 * The rows under `path`, a page at a time. Only the levels down to the one asked for are sent: a
 * change in a deeper one leaves this one as it is. While the month, a filter or the order loads,
 * the previous rows stay; rows of another field do not, they would sit under the wrong header.
 */
export function useLevel({ period, levels, filters, sort, descending }: LevelQuery, path: string[]) {
  const asked = levels.slice(0, path.length + 1);
  const field = asked[asked.length - 1];
  return useInfiniteQuery({
    queryKey: [...trackingKeys.month(period), "level", { levels: asked, path, filters: filterList(filters), sort, descending }] as const,
    // With its month: the rows kept while another one loads are read with their own.
    queryFn: async ({ pageParam, signal }) => ({
      ...(await queryLevel(period, { levels: asked, path, filters: filterList(filters), sort, descending, limit: PAGE_SIZE, offset: pageParam }, signal)),
      period,
    }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.has_more ? pages.reduce((sum, page) => sum + page.items.length, 0) : undefined),
    retry: retryTransient,
    staleTime: FRESH,
    placeholderData: (previous) => (previous?.pages[0]?.level === field ? previous : undefined),
  });
}

/** What a filter offers, under the other filters. */
export function useFieldValues(period: Period, field: string, q: string, filters: TrackingFilters) {
  const others = filterList(filters).filter((item) => item.field !== field);
  return useQuery({
    queryKey: [...trackingKeys.month(period), "options", { field, q, filters: others }] as const,
    queryFn: ({ signal }) => listFieldValues(period, { field, q: q || undefined, filters: others, limit: OPTIONS_LIMIT }, signal),
    retry: retryTransient,
    staleTime: FRESH,
    placeholderData: keepPreviousData,
  });
}

/**
 * The names of the values a shared link brings: the address only has them by code. One question
 * for the field, filtered by those values. One with no sales does not come back and keeps its code.
 */
export function useValueNames(period: Period, field: string, values: string[]) {
  return useQuery({
    queryKey: [...trackingKeys.month(period), "names", { field, values }] as const,
    queryFn: async ({ signal }) => {
      const body = { levels: [field], path: [], filters: [{ field, values }], sort: "net" as const, descending: true, limit: 200, offset: 0 };
      const page = await queryLevel(period, body, signal);
      return Object.fromEntries(page.items.map((item) => [item.value, item.label]));
    },
    enabled: values.length > 0,
    retry: retryTransient,
    staleTime: Infinity,
  });
}
