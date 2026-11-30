import { TRAINING_ADMIN_SEGMENT, TRAINING_SEGMENT } from "@/shared/config/areas.config";

/**
 * Who the screens manage routes for. `area`: the routes one area owns
 * («Rutas de formación», /[area]/formacion). `global`: every area's routes,
 * for whoever is in charge of training («Gestión de formación»,
 * /[area]/gestion-formacion, on in TI to begin with). Both use the same
 * editor; only the API prefix, the links and the owner-area picker change.
 */
export type TrainingScope =
  | { kind: "area"; area: string }
  /** `area` is the workspace area the module is opened from, for the links only. */
  | { kind: "global"; area: string };

export function scopeKey(scope: TrainingScope): string {
  return scope.kind === "area" ? `area:${scope.area}` : "admin";
}

export function apiBase(scope: TrainingScope): string {
  return scope.kind === "area" ? `/areas/${encodeURIComponent(scope.area)}/training` : "/training/admin";
}

export function scopeHref(scope: TrainingScope): string {
  return `/${scope.area}/${scope.kind === "area" ? TRAINING_SEGMENT : TRAINING_ADMIN_SEGMENT}`;
}

export function routeHref(scope: TrainingScope, routeId: string): string {
  return `${scopeHref(scope)}/${routeId}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route ids are UUIDs: anything else is a 404 without asking the API. */
export function isRouteId(value: string): boolean {
  return UUID.test(value);
}

export function scopeTitle(scope: TrainingScope): string {
  return scope.kind === "area" ? "Rutas de formación" : "Gestión de formación";
}
