import { apiDownload, apiFetch } from "@/shared/lib/api-client";

import type {
  QuizInput,
  RouteAdmin,
  RouteAdminDetail,
  RouteInput,
  RouteReport,
  SectionInput,
  StepInput,
  TrainingOptions,
  TrainingPermissions,
} from "../types/training.types";

const base = (area: string) => `/areas/${encodeURIComponent(area)}/training`;

export function getTrainingPermissions(area: string): Promise<TrainingPermissions> {
  return apiFetch<TrainingPermissions>(`${base(area)}/permissions`);
}

export function getTrainingOptions(area: string): Promise<TrainingOptions> {
  return apiFetch<TrainingOptions>(`${base(area)}/options`);
}

export function listRoutes(area: string): Promise<RouteAdmin[]> {
  return apiFetch<RouteAdmin[]>(`${base(area)}/routes`);
}

export function getRoute(area: string, id: string): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/routes/${id}`);
}

export function createRoute(area: string, input: RouteInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/routes`, { method: "POST", body: input });
}

export function updateRoute(
  area: string,
  id: string,
  input: Partial<RouteInput> & { published?: boolean }
): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/routes/${id}`, { method: "PATCH", body: input });
}

export function deleteRoute(area: string, id: string): Promise<void> {
  return apiFetch<void>(`${base(area)}/routes/${id}`, { method: "DELETE" });
}

export function createSection(area: string, routeId: string, input: SectionInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/routes/${routeId}/sections`, { method: "POST", body: input });
}

export function updateSection(area: string, id: string, input: Partial<SectionInput>): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/sections/${id}`, { method: "PATCH", body: input });
}

export function deleteSection(area: string, id: string): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/sections/${id}`, { method: "DELETE" });
}

export function orderSections(area: string, routeId: string, ids: string[]): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/routes/${routeId}/sections/order`, { method: "PUT", body: { ids } });
}

export function createStep(area: string, sectionId: string, input: StepInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/sections/${sectionId}/steps`, { method: "POST", body: input });
}

export function updateStep(area: string, id: string, input: Partial<StepInput>): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/steps/${id}`, { method: "PATCH", body: input });
}

export function deleteStep(area: string, id: string): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/steps/${id}`, { method: "DELETE" });
}

export function orderSteps(area: string, sectionId: string, ids: string[]): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/sections/${sectionId}/steps/order`, { method: "PUT", body: { ids } });
}

/** Replaces the whole quiz; `{ passing_score: null, questions: [] }` removes it. */
export function saveQuiz(area: string, stepId: string, input: QuizInput): Promise<RouteAdminDetail> {
  return apiFetch<RouteAdminDetail>(`${base(area)}/steps/${stepId}/quiz`, { method: "PUT", body: input });
}

export function getReport(area: string, routeId: string): Promise<RouteReport> {
  return apiFetch<RouteReport>(`${base(area)}/routes/${routeId}/report`);
}

export function downloadReport(area: string, routeId: string, slug: string): Promise<void> {
  return apiDownload(`${base(area)}/routes/${routeId}/report`, {
    query: { format: "csv" },
    fallbackName: `ruta-${slug}.csv`,
  });
}
