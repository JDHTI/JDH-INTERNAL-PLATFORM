/**
 * Ajuste de márgenes (`/margin-rules`, API #222). Margins travel as decimal fractions: "0.180000"
 * is 18 %. Requests take a fraction (0.18) or points (18); the screen sends fractions.
 */

/** A sales channel an exception applies to; `null` on an exception means all three. */
export type MarginChannel = "food" | "mayoristas" | "masivo_food";

/** What an exception matches: one SKU of a supplier, or a group, subcategory or category. */
export type MarginScope = "sku" | "grupo" | "subcategoria" | "categoria";

export interface MarginRulesPermissions {
  can_read: boolean;
  can_manage: boolean;
}

/**
 * What a recompute did. With the rules off (`applied: false`) nothing was written and `changed`
 * is how many products would change once they are turned on.
 */
export interface Recompute {
  products: number;
  changed: number;
  /** Active products whose supplier has no margin: they are left without one. */
  without_supplier: number;
  applied: boolean;
}

export interface SupplierMargin {
  supplier_code: string;
  supplier_name: string | null;
  food: string | null;
  mayoristas: string | null;
  masivo_food: string | null;
  market: string | null;
  note: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export interface MarginException {
  id: string;
  /** `null`: a general exception, for any supplier. */
  supplier_code: string | null;
  scope: MarginScope;
  value: string;
  channel: MarginChannel | null;
  margin: string;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_by: string;
  updated_at: string;
}

export interface UnconfiguredSupplier {
  /** `null`: products with no supplier in the master. */
  supplier_code: string | null;
  supplier_name: string | null;
  active_products: number;
}

export interface MarginRuleChange {
  id: string;
  entity: "proveedor" | "excepcion" | "recalculo" | "activacion";
  /** The supplier code, the exception id, "productos" or "reglas". */
  ref: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  actor: string;
  at: string;
}

export interface MarginRulesOverview {
  suppliers: SupplierMargin[];
  /** Only the active ones. */
  exceptions: MarginException[];
  unconfigured: UnconfiguredSupplier[];
  /** The latest 50, newest first. */
  changes: MarginRuleChange[];
  can_manage: boolean;
  /** False until someone turns the rules on: no product margin is written before. */
  is_live: boolean;
}

/** PUT /suppliers/{code}: null clears a channel; all four null removes the supplier. */
export interface SupplierInput {
  food: string | null;
  mayoristas: string | null;
  masivo_food: string | null;
  market: string | null;
  note: string | null;
}

export interface SupplierSaved {
  supplier: SupplierMargin;
  recompute: Recompute;
}

export interface ExceptionInput {
  supplier_code: string | null;
  scope: MarginScope;
  value: string;
  channel: MarginChannel | null;
  margin: string;
  note: string | null;
}

export interface ExceptionSaved {
  exception: MarginException;
  recompute: Recompute;
}

/** One condition for many references of a supplier; each one is its own exception (API #248). */
export interface SkuExceptionsInput {
  supplier_code: string;
  /** Up to 1.000 different ones. */
  skus: string[];
  channel: MarginChannel | null;
  margin: string;
  /** Null keeps the note an updated exception had. */
  note: string | null;
}

/** What happens, or happened once applied, to each reference. The rejected ones do not stop the rest. */
export interface SkuExceptionsReport {
  applied: boolean;
  created: number;
  updated: number;
  unchanged: number;
  items: { sku: string; action: "crear" | "actualizar" | "sin_cambio"; previous_margin: string | null }[];
  rejected: { sku: string; reason: string }[];
  /** Only when something was saved. */
  recompute: Recompute | null;
}

export interface SupplierImportReport {
  applied: boolean;
  rows_read: number;
  changes: { supplier_code: string; supplier_name: string | null; before: SupplierMargin | null; after: SupplierMargin }[];
  unchanged: number;
  /** Codes not in the commercial master: skipped. */
  unknown_codes: string[];
  /** A code twice with different margins: the first row was taken. */
  conflicts: string[];
  issues: string[];
  recompute: Recompute | null;
}
