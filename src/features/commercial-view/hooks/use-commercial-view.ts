"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { WORKSPACE_PATH } from "@/shared/config/general.config";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";

import {
  endCommercialView,
  getCommercialView,
  searchCommercialViewPeople,
  startCommercialView,
} from "../services/commercial-view.service";
import type { CommercialViewKind } from "../types/commercial-view.types";

export const commercialViewKeys = {
  all: ["commercial-view"] as const,
  state: ["commercial-view", "state"] as const,
  people: (kind: CommercialViewKind, q: string) => ["commercial-view", "people", kind, q] as const,
};

/**
 * Whether the person may use the view, and who they are seeing as. Asked once per page load:
 * entering and leaving reload the page, and the banner asks again when the view expires.
 */
export function useCommercialViewState() {
  return useQuery({
    queryKey: commercialViewKeys.state,
    queryFn: getCommercialView,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    // An API without the view (404) or a failed call just leaves the feature out.
    retry: false,
  });
}

export function useCommercialViewPeople(kind: CommercialViewKind, query: string, enabled: boolean) {
  const q = useDebouncedValue(query.trim());
  return useQuery({
    queryKey: commercialViewKeys.people(kind, q),
    queryFn: () => searchCommercialViewPeople(kind, q),
    enabled,
    staleTime: 60_000,
  });
}

/**
 * The view changes who every request acts as: areas, menu, permissions, server-rendered pages.
 * A full load to the workspace starts from an empty cache and lets the server pick the area,
 * so nothing of the previous identity stays on screen.
 */
function reloadWorkspace() {
  window.location.assign(WORKSPACE_PATH);
}

export function useStartCommercialView() {
  return useMutation({
    mutationFn: ({ kind, code }: { kind: CommercialViewKind; code: string }) => startCommercialView(kind, code),
    onSuccess: reloadWorkspace,
  });
}

export function useEndCommercialView() {
  return useMutation({
    mutationFn: endCommercialView,
    onSuccess: reloadWorkspace,
  });
}
