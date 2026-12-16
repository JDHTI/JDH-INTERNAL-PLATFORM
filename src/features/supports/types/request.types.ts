import type { Decimal } from "@/shared/lib/format";
import type { SupplierSupport } from "./support.types";

export interface SupportPermissions {
  can_manage: boolean; can_request: boolean; can_review: boolean;
  /** BI or a designated user: decides the internal supports asked from the quoter. */
  can_review_internal?: boolean;
  /** Asked internal supports from the quoter: sees their own. */
  can_request_internal?: boolean;
  /**
   * A director of the commercial master who decides the requests assigned to them
   * (`?assigned=true`). False for a coordinator (API #210) and for one whose requests the admins decide.
   */
  can_review_assigned?: boolean;
  /**
   * Which supports the master lists: all (BI, Comercial's leaders, admins), team or mine (the
   * NITs of the portfolio plus the general supports) or none (no customers assigned).
   */
  customer_scope?: "all" | "team" | "mine" | "none";
  /**
   * BI's leader and the superadmins: deletes supports and requests for good. Missing on API
   * builds without the deletions (API #106): nothing is offered then.
   */
  can_delete?: boolean;
}

/** What a delete answers: how many went. */
export interface DeleteResult {
  deleted: number;
}
export type RequestStatus = "pendiente" | "aprobada" | "rechazada";
export type RequestMode = "margen_minimo" | "porcentaje" | "costo_neto";
export interface SupportRequest {
  /** margen_minimo since rules v2; porcentaje and costo_neto are the earlier requests, still decided. */
  id: string; support_id: string; mode: RequestMode;
  supplier_name?: string | null; supplier_code?: string | null;
  value: Decimal; reason: string; status: RequestStatus; requested_by: string;
  created_at: string; version: number; support_version: number;
  snapshot: Partial<SupplierSupport>; decided_by: string | null;
  decided_at: string | null; decision_reason: string | null;
}
export interface SupportEvent {
  id: string; event_type: string; actor: string; created_at: string;
  reason: string | null; request_id: string | null; support_id: string;
  before: Record<string, unknown> | null; after: Record<string, unknown> | null;
}
export interface RequestDetail extends SupportRequest { support: SupplierSupport; events: SupportEvent[] }
export interface BatchRequestItem { support_id: string; version: number; value: number; reason: string }
