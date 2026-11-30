import { TRAINING_SEGMENT } from "@/shared/config/areas.config";

export function trainingHref(area: string): string {
  return `/${area}/${TRAINING_SEGMENT}`;
}

export function routeHref(area: string, routeId: string): string {
  return `${trainingHref(area)}/${routeId}`;
}

const DAY = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });

/** "2026-11-30T15:04:00Z" → "30 nov 2026". */
export function formatDay(iso: string): string {
  return DAY.format(new Date(iso));
}

/** Hire dates are plain days ("2026-11-02"): read them as local, not UTC. */
export function formatPlainDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return DAY.format(new Date(Date.UTC(year, month - 1, date, 12)));
}

/** Whole days since a plain day, for the «new hires» filter. */
export function daysSince(day: string, now: Date = new Date()): number {
  const [year, month, date] = day.split("-").map(Number);
  return Math.floor((now.getTime() - Date.UTC(year, month - 1, date)) / 86_400_000);
}
