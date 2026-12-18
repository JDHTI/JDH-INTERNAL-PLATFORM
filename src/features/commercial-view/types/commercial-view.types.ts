/** Who BI or a platform admin can see Comercial as (API #225). */
export type CommercialViewKind = "seller" | "coordinator" | "director";

/** The person the session is seeing Comercial as, while the view is on. */
export interface ActiveCommercialView {
  kind: CommercialViewKind;
  kind_label: string;
  code: string;
  name: string | null;
  email: string | null;
  /** False when the person has no platform user: the view uses Comercial's role for the kind. */
  has_user: boolean;
  role_name: string;
  started_at: string;
  expires_at: string;
}

/** `GET /commercial-view`: always answered as the real user. */
export interface CommercialViewState {
  can_use: boolean;
  active: ActiveCommercialView | null;
}

/** One row of `GET /commercial-view/people`. */
export interface CommercialViewPerson {
  kind: CommercialViewKind;
  code: string;
  name: string | null;
  email: string | null;
  team: string | null;
  has_user: boolean;
}

export const COMMERCIAL_VIEW_KINDS: { value: CommercialViewKind; label: string }[] = [
  { value: "seller", label: "Vendedor" },
  { value: "coordinator", label: "Coordinador" },
  { value: "director", label: "Director" },
];
