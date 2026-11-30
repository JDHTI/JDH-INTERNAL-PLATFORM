"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { scopeKey, type TrainingScope } from "../lib/scope";
import {
  addAssignees,
  createRoute,
  getReport,
  getRoute,
  getTrainingOptions,
  getTrainingPermissions,
  listAssignees,
  listRoutes,
  removeAssignee,
  searchPeople,
  searchRouteDocuments,
  updateRoute,
} from "../services/training.service";
import type { NewRouteInput, RouteAdminDetail, RouteInput } from "../types/training.types";

export const trainingKeys = {
  all: (scope: TrainingScope) => ["training", scopeKey(scope)] as const,
  permissions: (scope: TrainingScope) => [...trainingKeys.all(scope), "permissions"] as const,
  options: (scope: TrainingScope) => [...trainingKeys.all(scope), "options"] as const,
  routes: (scope: TrainingScope) => [...trainingKeys.all(scope), "routes"] as const,
  route: (scope: TrainingScope, id: string) => [...trainingKeys.all(scope), "route", id] as const,
  report: (scope: TrainingScope, id: string) => [...trainingKeys.all(scope), "report", id] as const,
  assignees: (scope: TrainingScope, id: string) => [...trainingKeys.all(scope), "assignees", id] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

export function useTrainingPermissions(scope: TrainingScope) {
  return useQuery({
    queryKey: trainingKeys.permissions(scope),
    queryFn: () => getTrainingPermissions(scope),
    retry: retryTransient,
    staleTime: 5 * 60_000,
  });
}

export function useTrainingOptions(scope: TrainingScope, enabled = true) {
  return useQuery({
    queryKey: trainingKeys.options(scope),
    queryFn: () => getTrainingOptions(scope),
    retry: retryTransient,
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useRoutes(scope: TrainingScope, enabled = true) {
  return useQuery({ queryKey: trainingKeys.routes(scope), queryFn: () => listRoutes(scope), retry: retryTransient, enabled });
}

export function useRoute(scope: TrainingScope, id: string, enabled = true) {
  return useQuery({ queryKey: trainingKeys.route(scope, id), queryFn: () => getRoute(scope, id), retry: retryTransient, enabled });
}

export function useReport(scope: TrainingScope, id: string, enabled = true) {
  return useQuery({ queryKey: trainingKeys.report(scope, id), queryFn: () => getReport(scope, id), retry: retryTransient, enabled });
}

export function useRouteDocuments(scope: TrainingScope, routeId: string, ownerArea: string, q: string) {
  return useQuery({
    queryKey: [...trainingKeys.all(scope), "documents", routeId, q] as const,
    queryFn: () => searchRouteDocuments(scope, routeId, ownerArea, q || undefined),
    retry: retryTransient,
    staleTime: 30_000,
  });
}

export function useCreateRoute(scope: TrainingScope) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NewRouteInput) => createRoute(scope, input),
    onSuccess: (route) => {
      client.setQueryData(trainingKeys.route(scope, route.id), route);
      void client.invalidateQueries({ queryKey: trainingKeys.routes(scope) });
    },
  });
}

/**
 * Every edit inside a route answers with the whole route, so the editor takes
 * it as is instead of reading it again; the list only needs its counts fresh.
 */
export function useRouteEdit<TInput>(scope: TrainingScope, routeId: string, edit: (input: TInput) => Promise<RouteAdminDetail>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: edit,
    onSuccess: (route) => {
      client.setQueryData(trainingKeys.route(scope, routeId), route);
      void client.invalidateQueries({ queryKey: trainingKeys.routes(scope) });
    },
  });
}

export function useUpdateRoute(scope: TrainingScope, routeId: string) {
  return useRouteEdit(scope, routeId, (input: Partial<RouteInput> & { published?: boolean }) =>
    updateRoute(scope, routeId, input)
  );
}

export function useAssignees(scope: TrainingScope, routeId: string, enabled = true) {
  return useQuery({
    queryKey: trainingKeys.assignees(scope, routeId),
    queryFn: () => listAssignees(scope, routeId),
    retry: retryTransient,
    enabled,
  });
}

export function usePeopleSearch(scope: TrainingScope, q: string, enabled: boolean) {
  return useQuery({
    queryKey: [...trainingKeys.all(scope), "people", q] as const,
    queryFn: () => searchPeople(scope, q),
    retry: retryTransient,
    enabled,
    staleTime: 30_000,
  });
}

/** Assigning changes the list's count and who appears in the report. */
function useInvalidateAfterAssign(scope: TrainingScope, routeId: string) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: trainingKeys.routes(scope) });
    void client.invalidateQueries({ queryKey: trainingKeys.route(scope, routeId) });
    void client.invalidateQueries({ queryKey: trainingKeys.report(scope, routeId) });
  };
}

export function useAddAssignees(scope: TrainingScope, routeId: string) {
  const client = useQueryClient();
  const invalidate = useInvalidateAfterAssign(scope, routeId);
  return useMutation({
    mutationFn: (userIds: string[]) => addAssignees(scope, routeId, userIds),
    onSuccess: (assignees) => {
      client.setQueryData(trainingKeys.assignees(scope, routeId), assignees);
      invalidate();
    },
  });
}

export function useRemoveAssignee(scope: TrainingScope, routeId: string) {
  const client = useQueryClient();
  const invalidate = useInvalidateAfterAssign(scope, routeId);
  return useMutation({
    mutationFn: (userId: string) => removeAssignee(scope, routeId, userId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: trainingKeys.assignees(scope, routeId) });
      invalidate();
    },
  });
}
