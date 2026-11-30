import { searchDocuments } from "@/features/documents/services/documents.service";
import type { DocumentPage } from "@/features/documents/types/document.types";
import { apiDownload, apiFetch } from "@/shared/lib/api-client";

import { apiBase, type TrainingScope } from "../lib/scope";
import type {
  Assignee,
  NewRouteInput,
  QuizInput,
  RouteAdmin,
  RouteAdminDetail,
  RouteInput,
  RouteReport,
  SectionInput,
  StepInput,
  TrainingOptions,
  TrainingPermissions,
  TrainingPerson,
} from "../types/training.types";

/*
 * Every call takes the scope: `/areas/{slug}/training` for an area's own
 * routes, `/training/admin` for whoever manages all of them. The two answer
 * the same shapes (docs/rutas-formacion.md).
 */

export function getTrainingPermissions(scope: TrainingScope): Promise<TrainingPermissions> {
  return apiFetch<TrainingPermissions>(`${apiBase(scope)}/permissions`);
}

export function getTrainingOptions(scope: TrainingScope): Promise<TrainingOptions> {
  return apiFetch<TrainingOptions>(`${apiBase(scope)}/options`);
}

export function listRoutes(scope: TrainingScope): Promise<RouteAdmin[]> {
  return apiFetch<RouteAdmin[]>(`${apiBase(scope)}/routes`);
}

export function getRoute(scope: TrainingScope, id: string): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/routes/${id}`);
}

/** In an area the owner is that area; the global scope sends `owner_area_slug`. */
export function createRoute(scope: TrainingScope, input: NewRouteInput): Promise<RouteAdminDetail> {
  const body = scope.kind === "area" ? { ...input, owner_area_slug: undefined } : input;
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/routes`, { method: "POST", body });
}

export function updateRoute(
  scope: TrainingScope,
  id: string,
  input: Partial<RouteInput> & { published?: boolean }
): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/routes/${id}`, { method: "PATCH", body: input });
}

export function deleteRoute(scope: TrainingScope, id: string): Promise<void> {
  return apiFetch<void>(`${apiBase(scope)}/routes/${id}`, { method: "DELETE" });
}

export function createSection(scope: TrainingScope, routeId: string, input: SectionInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/routes/${routeId}/sections`, { method: "POST", body: input });
}

export function updateSection(scope: TrainingScope, id: string, input: Partial<SectionInput>): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/sections/${id}`, { method: "PATCH", body: input });
}

export function deleteSection(scope: TrainingScope, id: string): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/sections/${id}`, { method: "DELETE" });
}

export function orderSections(scope: TrainingScope, routeId: string, ids: string[]): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/routes/${routeId}/sections/order`, { method: "PUT", body: { ids } });
}

export function createStep(scope: TrainingScope, sectionId: string, input: StepInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/sections/${sectionId}/steps`, { method: "POST", body: input });
}

export function updateStep(scope: TrainingScope, id: string, input: Partial<StepInput>): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/steps/${id}`, { method: "PATCH", body: input });
}

export function deleteStep(scope: TrainingScope, id: string): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/steps/${id}`, { method: "DELETE" });
}

export function orderSteps(scope: TrainingScope, sectionId: string, ids: string[]): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/sections/${sectionId}/steps/order`, { method: "PUT", body: { ids } });
}

/** Replaces the whole quiz; `{ passing_score: null, questions: [] }` removes it. */
export function saveQuiz(scope: TrainingScope, stepId: string, input: QuizInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${apiBase(scope)}/steps/${stepId}/quiz`, { method: "PUT", body: input });
}

/**
 * Documents a step can point to: the owner area's repository. An area's own
 * manager already reads it through the document manager; whoever manages
 * every area goes through the route, since they need no access to each
 * area's documents.
 */
export function searchRouteDocuments(
  scope: TrainingScope,
  routeId: string,
  ownerArea: string,
  q: string | undefined
): Promise<DocumentPage> {
  if (scope.kind === "area") return searchDocuments({ area: ownerArea, q, page: 1, size: 8 });
  return apiFetch<DocumentPage>(`${apiBase(scope)}/routes/${routeId}/documents`, { query: { q, page: 1, size: 8 } });
}

export function listAssignees(scope: TrainingScope, routeId: string): Promise<Assignee[]> {
  return apiFetch<Assignee[]>(`${apiBase(scope)}/routes/${routeId}/assignees`);
}

/** Idempotent: assigning someone who already has it is not an error. Answers the whole list. */
export function addAssignees(scope: TrainingScope, routeId: string, userIds: string[]): Promise<Assignee[]> {
  return apiFetch<Assignee[]>(`${apiBase(scope)}/routes/${routeId}/assignees`, { method: "POST", body: { user_ids: userIds } });
}

/** Their attendance and attempts stay in the record. */
export function removeAssignee(scope: TrainingScope, routeId: string, userId: string): Promise<void> {
  return apiFetch<void>(`${apiBase(scope)}/routes/${routeId}/assignees/${userId}`, { method: "DELETE" });
}

export function searchPeople(scope: TrainingScope, q: string): Promise<TrainingPerson[]> {
  return apiFetch<TrainingPerson[]>(`${apiBase(scope)}/people`, { query: { q } });
}

export function getReport(scope: TrainingScope, routeId: string): Promise<RouteReport> {
  return apiFetch<RouteReport>(`${apiBase(scope)}/routes/${routeId}/report`);
}

export function downloadReport(scope: TrainingScope, routeId: string, slug: string): Promise<void> {
  return apiDownload(`${apiBase(scope)}/routes/${routeId}/report`, {
    query: { format: "csv" },
    fallbackName: `ruta-${slug}.csv`,
  });
}
