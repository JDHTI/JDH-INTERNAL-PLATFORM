"use client";

import { useQueries, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import { getRulesDoc, listRulesDocs } from "../services/business-rules.service";

export const businessRulesKeys = {
  all: ["business-rules"] as const,
  index: () => [...businessRulesKeys.all, "index"] as const,
  doc: (slug: string) => [...businessRulesKeys.all, "doc", slug] as const,
};

/** The documents change only with a deploy of the API, so they are kept a while. */
const STALE_MS = 10 * 60_000;

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404].includes(error.status)) && count < 1;

export function useRulesIndex() {
  return useQuery({ queryKey: businessRulesKeys.index(), queryFn: listRulesDocs, staleTime: STALE_MS, retry: retryTransient });
}

/**
 * Every document at once: the search goes through all of their rules, and there are few (4 today,
 * 13 when the API has them all).
 */
export function useRulesDocs(slugs: string[]) {
  return useQueries({
    queries: slugs.map((slug) => ({
      queryKey: businessRulesKeys.doc(slug),
      queryFn: () => getRulesDoc(slug),
      staleTime: STALE_MS,
      retry: retryTransient,
    })),
  });
}
