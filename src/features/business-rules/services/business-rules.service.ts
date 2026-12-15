import { apiFetch } from "@/shared/lib/api-client";

import type { RulesDoc, RulesDocSummary } from "../types/business-rules.types";

/** Every document BI reads, in order; 403 without `reglas-negocio`. */
export function listRulesDocs(): Promise<RulesDocSummary[]> {
  return apiFetch<RulesDocSummary[]>("/business-rules");
}

/** One document's Markdown; 404 for an unknown slug. */
export function getRulesDoc(slug: string): Promise<RulesDoc> {
  return apiFetch<RulesDoc>(`/business-rules/${encodeURIComponent(slug)}`);
}
