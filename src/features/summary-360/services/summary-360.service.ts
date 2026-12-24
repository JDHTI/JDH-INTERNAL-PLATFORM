import { apiFetch } from "@/shared/lib/api-client";

import type { Summary360, Summary360Filters } from "../types/summary-360.types";

/** Empty values are dropped by the client: no C.O. is the national total. Read live from the DWH; a 503 means it did not answer in time. */
export function getSummary360(filters: Summary360Filters): Promise<Summary360> {
  return apiFetch<Summary360>("/summary360", {
    query: {
      year: filters.year,
      month: filters.month,
      co: filters.co,
      category: filters.category,
      subcategory: filters.subcategory,
      line: filters.line,
      manufacturer: filters.manufacturer,
      supplier: filters.supplier,
      channel: filters.channel,
    },
  });
}
