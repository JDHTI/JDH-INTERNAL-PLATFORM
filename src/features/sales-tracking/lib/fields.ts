import type { TrackingField, TrackingFilters } from "../types/sales-tracking.types";

/** The fields by group, in the API's order. */
export function groupFields(fields: TrackingField[]): [group: string, fields: TrackingField[]][] {
  const groups = new Map<string, TrackingField[]>();
  for (const field of fields) groups.set(field.group, [...(groups.get(field.group) ?? []), field]);
  return [...groups];
}

/** What a view can really ask: a field the API does not have (an old link) would answer 422. */
export function knownOnly(fields: TrackingField[], levels: string[], filters: TrackingFilters, fallback: string[]) {
  const known = new Set(fields.map((field) => field.key));
  const found = levels.filter((level) => known.has(level));
  return {
    levels: found.length > 0 ? found : fallback,
    filters: Object.fromEntries(Object.entries(filters).filter(([field]) => known.has(field))),
  };
}

/** A blank value is «(sin dato)». */
export const valueName = (value: string, name: string | undefined) => name || value || "(sin dato)";
