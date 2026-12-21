import { apiFetch } from "@/shared/lib/api-client";

import {
  HISTORY_PAGE_SIZE,
  PEOPLE_PAGE_SIZE,
  type Classification,
  type ClassificationInput,
  type ClassificationPatch,
  type ClassifiedUser,
  type ClassifyByEmailInput,
  type ClassifyInput,
  type CustomerDelegationPermissions,
  type DelegateSellersInput,
  type DelegationEvent,
  type DelegationPatch,
  type Page,
  type PeopleFilters,
  type SellerDelegation,
  type SellerOption,
} from "../types/customer-delegations.types";

const BASE = "/customer-delegations";

/** Open to everyone signed in: answers false instead of 403. */
export function getPermissions(): Promise<CustomerDelegationPermissions> {
  return apiFetch(`${BASE}/permissions`);
}

export function listClassifications(includeInactive: boolean): Promise<Classification[]> {
  return apiFetch(`${BASE}/classifications`, { query: { include_inactive: includeInactive } });
}

/** 409 when the name is taken. */
export function createClassification(input: ClassificationInput): Promise<Classification> {
  return apiFetch(`${BASE}/classifications`, { method: "POST", body: input });
}

/** The level never changes after creation (409 if sent). */
export function updateClassification(id: string, patch: ClassificationPatch): Promise<Classification> {
  return apiFetch(`${BASE}/classifications/${encodeURIComponent(id)}`, { method: "PATCH", body: patch });
}

export function listPeople(filters: PeopleFilters): Promise<Page<ClassifiedUser>> {
  return apiFetch(`${BASE}/users`, {
    query: {
      q: filters.q || undefined,
      status: filters.status,
      classification_id: filters.classificationId || undefined,
      page: filters.page,
      size: PEOPLE_PAGE_SIZE,
    },
  });
}

/** 404: the e-mail has no platform user. 409: inactive, or already classified (that one is edited). */
export function classifyByEmail(input: ClassifyByEmailInput): Promise<ClassifiedUser> {
  return apiFetch(`${BASE}/users`, { method: "POST", body: input });
}

export function updateClassifiedUser(userId: string, input: ClassifyInput): Promise<ClassifiedUser> {
  return apiFetch(`${BASE}/users/${encodeURIComponent(userId)}`, { method: "PUT", body: input });
}

/** Closes the classification and ends every assignment in force. */
export function removeClassification(userId: string): Promise<void> {
  return apiFetch(`${BASE}/users/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

export function listDelegations(userId: string, includeEnded: boolean): Promise<SellerDelegation[]> {
  return apiFetch(`${BASE}/users/${encodeURIComponent(userId)}/delegations`, { query: { include_ended: includeEnded } });
}

export function delegateSellers(userId: string, input: DelegateSellersInput): Promise<SellerDelegation[]> {
  return apiFetch(`${BASE}/users/${encodeURIComponent(userId)}/delegations`, { method: "POST", body: input });
}

export function updateDelegation(id: string, patch: DelegationPatch): Promise<SellerDelegation> {
  return apiFetch(`${BASE}/delegations/${encodeURIComponent(id)}`, { method: "PATCH", body: patch });
}

/** Ends it today. */
export function endDelegation(id: string): Promise<void> {
  return apiFetch(`${BASE}/delegations/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function searchSellers(q: string): Promise<Page<SellerOption>> {
  return apiFetch(`${BASE}/sellers`, { query: { q: q || undefined, page: 1, size: 20 } });
}

export function listHistory(userId: string, page: number): Promise<Page<DelegationEvent>> {
  return apiFetch(`${BASE}/history`, { query: { user_id: userId, page, size: HISTORY_PAGE_SIZE } });
}
