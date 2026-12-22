/*
 * Contract of /api/v1/customer-delegations (internal-platform-api, docs/contracts/customer-delegations.md):
 * a person gets a classification, which sets what they see (every customer in the quoter, or the
 * customers of the sellers assigned to them), and dated seller assignments.
 */

/** `all`: every customer, in the quoter only. `assigned`: the customers of the sellers given to the person. */
export type AccessLevel = "all" | "assigned";

export interface Classification {
  id: string;
  key: string;
  name: string;
  description: string | null;
  access_level: AccessLevel;
  is_active: boolean;
  /** People classified with it today. */
  user_count: number;
}

export type DelegationStatus = "vigente" | "programada" | "vencida" | "terminada";

export interface SellerDelegation {
  id: string;
  seller_code: string;
  seller_name: string;
  seller_team: string | null;
  /** "YYYY-MM-DD". */
  valid_from: string;
  /** "YYYY-MM-DD", inclusive: access ends the day after. */
  valid_until: string;
  reason: string | null;
  status: DelegationStatus;
  created_by_name: string;
  created_at: string;
  ended_by_name: string | null;
  ended_at: string | null;
}

export type ClassifiedUserStatus = "vigente" | "vencido";

export interface ClassifiedUser {
  id: string;
  user: { id: string; name: string; email: string; is_active: boolean };
  classification: Classification;
  valid_from: string;
  /** Null: no end date. */
  valid_until: string | null;
  status: ClassifiedUserStatus;
  note: string | null;
  /** The assignments in force today. */
  active_sellers: SellerDelegation[];
  /** Whether a role of theirs grants the quoter or the list updates; classifying does not. */
  has_quoter_access: boolean;
  warnings: "sin_cotizador"[];
  created_by_name: string;
  created_at: string;
}

export interface SellerOption {
  code: string;
  name: string;
  team: string | null;
  coordinator_name: string | null;
  /** Who else has this seller delegated, and until when. */
  delegates: { user_name: string; valid_until: string }[];
}

export interface DelegationEvent {
  at: string;
  by_name: string;
  action: string;
  user_name: string;
  detail: Record<string, unknown>;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface CustomerDelegationPermissions {
  can_read: boolean;
  can_manage: boolean;
}

/** The people list filter; `todos` includes the expired classifications. */
export type PeopleStatusFilter = "vigente" | "vencido" | "todos";

export interface PeopleFilters {
  q: string;
  status: PeopleStatusFilter;
  classificationId: string;
  page: number;
}

export interface ClassificationInput {
  name: string;
  description: string | null;
  access_level: AccessLevel;
}

export interface ClassificationPatch {
  name?: string;
  description?: string | null;
  is_active?: boolean;
}

/** `PUT /users/{user_id}`: changes the classification of someone already classified. */
export interface ClassifyInput {
  classification_id: string;
  valid_from: string;
  valid_until: string | null;
  note: string | null;
}

/** `POST /users`: classifies someone for the first time, found by their corporate e-mail. */
export interface ClassifyByEmailInput extends ClassifyInput {
  email: string;
}

export interface DelegateSellersInput {
  seller_codes: string[];
  valid_from: string;
  valid_until: string;
  reason: string | null;
}

export interface DelegationPatch {
  valid_until?: string;
  reason?: string | null;
}

export const PEOPLE_PAGE_SIZE = 50;
export const HISTORY_PAGE_SIZE = 20;
/** The API takes up to 50 sellers in one assignment. */
export const MAX_SELLERS_PER_ASSIGNMENT = 50;
