"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/shared/lib/api-client";

import {
  classifyByEmail,
  createClassification,
  delegateSellers,
  endDelegation,
  getPermissions,
  listClassifications,
  listDelegations,
  listHistory,
  listPeople,
  removeClassification,
  searchSellers,
  updateClassification,
  updateClassifiedUser,
  updateDelegation,
} from "../services/customer-delegations.service";
import type {
  ClassificationInput,
  ClassificationPatch,
  ClassifyByEmailInput,
  ClassifyInput,
  DelegateSellersInput,
  DelegationPatch,
  PeopleFilters,
} from "../types/customer-delegations.types";

export const delegationKeys = {
  all: ["customer-delegations"] as const,
  permissions: () => [...delegationKeys.all, "permissions"] as const,
  classifications: (includeInactive: boolean) => [...delegationKeys.all, "classifications", includeInactive] as const,
  people: (filters: PeopleFilters) => [...delegationKeys.all, "people", filters] as const,
  delegations: (userId: string, includeEnded: boolean) => [...delegationKeys.all, "delegations", userId, includeEnded] as const,
  sellers: (q: string) => [...delegationKeys.all, "sellers", q] as const,
  history: (userId: string, page: number) => [...delegationKeys.all, "history", userId, page] as const,
};

const retryTransient = (count: number, error: Error) =>
  !(error instanceof ApiError && [401, 403, 404, 409, 422, 429].includes(error.status)) && count < 1;

export function useDelegationPermissions() {
  return useQuery({ queryKey: delegationKeys.permissions(), queryFn: getPermissions, retry: retryTransient, staleTime: 5 * 60_000 });
}

export function useClassifications(includeInactive: boolean, enabled = true) {
  return useQuery({
    queryKey: delegationKeys.classifications(includeInactive),
    queryFn: () => listClassifications(includeInactive),
    retry: retryTransient,
    enabled,
  });
}

export function useClassifiedPeople(filters: PeopleFilters, enabled = true) {
  return useQuery({
    queryKey: delegationKeys.people(filters),
    queryFn: () => listPeople(filters),
    retry: retryTransient,
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSellerDelegations(userId: string | null, includeEnded: boolean) {
  return useQuery({
    queryKey: delegationKeys.delegations(userId ?? "", includeEnded),
    queryFn: () => listDelegations(userId as string, includeEnded),
    retry: retryTransient,
    enabled: userId !== null,
  });
}

/** Lists on focus with an empty text, so the first sellers show before typing. */
export function useSellerSearch(q: string, enabled: boolean) {
  return useQuery({
    queryKey: delegationKeys.sellers(q),
    queryFn: () => searchSellers(q),
    retry: retryTransient,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    enabled,
  });
}

export function useDelegationHistory(userId: string | null, page: number) {
  return useQuery({
    queryKey: delegationKeys.history(userId ?? "", page),
    queryFn: () => listHistory(userId as string, page),
    retry: retryTransient,
    placeholderData: keepPreviousData,
    enabled: userId !== null,
  });
}

/**
 * A change to one person moves the people list, the classifications' counts, the person's
 * assignments and the history together, so every write refreshes the module's queries (but the
 * permissions, which a write never changes).
 */
function useInvalidate() {
  const client = useQueryClient();
  return () =>
    client.invalidateQueries({
      queryKey: delegationKeys.all,
      predicate: (query) => query.queryKey[1] !== "permissions",
    });
}

export function useSaveClassification() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: ClassificationInput | ClassificationPatch }) =>
      id ? updateClassification(id, input) : createClassification(input as ClassificationInput),
    onSuccess: invalidate,
  });
}

/** Someone new by e-mail (`POST /users`), or a change to someone already classified (`PUT`). */
export function useClassifyPerson() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (args: { kind: "new"; input: ClassifyByEmailInput } | { kind: "edit"; userId: string; input: ClassifyInput }) =>
      args.kind === "new" ? classifyByEmail(args.input) : updateClassifiedUser(args.userId, args.input),
    onSuccess: invalidate,
  });
}

export function useRemoveClassification() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: removeClassification, onSuccess: invalidate });
}

export function useDelegateSellers() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: DelegateSellersInput }) => delegateSellers(userId, input),
    onSuccess: invalidate,
  });
}

export function useUpdateDelegation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: DelegationPatch }) => updateDelegation(id, patch),
    onSuccess: invalidate,
  });
}

export function useEndDelegation() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: endDelegation, onSuccess: invalidate });
}
