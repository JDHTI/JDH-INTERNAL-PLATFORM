import { apiFetch } from "@/shared/lib/api-client";

import type {
  ActiveCommercialView,
  CommercialViewKind,
  CommercialViewPerson,
  CommercialViewState,
} from "../types/commercial-view.types";

const BASE = "/commercial-view";

export function getCommercialView(): Promise<CommercialViewState> {
  return apiFetch<CommercialViewState>(BASE);
}

export function searchCommercialViewPeople(kind: CommercialViewKind, q: string): Promise<CommercialViewPerson[]> {
  return apiFetch<CommercialViewPerson[]>(`${BASE}/people`, { query: { kind, q: q || undefined } });
}

/** Sets the view cookie (8 h); every later request acts as the person. */
export function startCommercialView(kind: CommercialViewKind, code: string): Promise<ActiveCommercialView> {
  return apiFetch<ActiveCommercialView>(BASE, { method: "POST", body: { kind, code } });
}

export function endCommercialView(): Promise<void> {
  return apiFetch<void>(BASE, { method: "DELETE" });
}
