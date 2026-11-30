"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import {
  createRoute,
  getReport,
  getRoute,
  getTrainingOptions,
  getTrainingPermissions,
  listRoutes,
  updateRoute,
} from "../services/training.service";
import type { RouteAdminDetail, RouteInput } from "../types/training.types";

export const trainingKeys = {
  all: (area: string) => ["training", area] as const,
  permissions: (area: string) => [...trainingKeys.all(area), "permissions"] as const,
  options: (area: string) => [...trainingKeys.all(area), "options"] as const,
  routes: (area: string) => [...trainingKeys.all(area), "routes"] as const,
  route: (area: string, id: string) => [...trainingKeys.all(area), "route", id] as const,
  report: (area: string, id: string) => [...trainingKeys.all(area), "report", id] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

export function useTrainingPermissions(area: string) {
  return useQuery({
    queryKey: trainingKeys.permissions(area),
    queryFn: () => getTrainingPermissions(area),
    retry: retryTransient,
    staleTime: 5 * 60_000,
  });
}

export function useTrainingOptions(area: string, enabled = true) {
  return useQuery({
    queryKey: trainingKeys.options(area),
    queryFn: () => getTrainingOptions(area),
    retry: retryTransient,
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useRoutes(area: string, enabled = true) {
  return useQuery({ queryKey: trainingKeys.routes(area), queryFn: () => listRoutes(area), retry: retryTransient, enabled });
}

export function useRoute(area: string, id: string, enabled = true) {
  return useQuery({ queryKey: trainingKeys.route(area, id), queryFn: () => getRoute(area, id), retry: retryTransient, enabled });
}

export function useReport(area: string, id: string, enabled = true) {
  return useQuery({ queryKey: trainingKeys.report(area, id), queryFn: () => getReport(area, id), retry: retryTransient, enabled });
}

export function useCreateRoute(area: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: RouteInput) => createRoute(area, input),
    onSuccess: (route) => {
      client.setQueryData(trainingKeys.route(area, route.id), route);
      void client.invalidateQueries({ queryKey: trainingKeys.routes(area) });
    },
  });
}

/**
 * Every edit inside a route answers with the whole route, so the editor takes
 * it as is instead of reading it again; the list only needs its counts fresh.
 */
export function useRouteEdit<TInput>(area: string, routeId: string, edit: (input: TInput) => Promise<RouteAdminDetail>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: edit,
    onSuccess: (route) => {
      client.setQueryData(trainingKeys.route(area, routeId), route);
      void client.invalidateQueries({ queryKey: trainingKeys.routes(area) });
    },
  });
}

export function useUpdateRoute(area: string, routeId: string) {
  return useRouteEdit(area, routeId, (input: Partial<RouteInput> & { published?: boolean }) =>
    updateRoute(area, routeId, input)
  );
}
