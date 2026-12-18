import { ApiError } from "@/shared/lib/api-client";

import type { GlobalSupportItem, SupportCreateBody } from "../types/support.types";

/** The 409's `code` when a global support was sent without `confirm_global` (API #226). */
export const GLOBAL_CONFIRMATION = "confirmar_apoyo_global";

/**
 * The global supports a write was refused for: a 409 with `code` `confirmar_apoyo_global` that
 * lists them in `global_supports`. Any other error, null.
 */
export function globalSupportsOf(error: unknown): GlobalSupportItem[] | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = error.body as { code?: unknown; global_supports?: unknown } | null;
  if (body?.code !== GLOBAL_CONFIRMATION) return null;
  return Array.isArray(body.global_supports) ? (body.global_supports as GlobalSupportItem[]) : [];
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item !== "") : []);

/**
 * What a support about to be created covers, when it is global (no customer or no reference),
 * worded as the API words it (`domain/scope.py`), so the confirmation opens before anything is
 * sent. Null when it has a customer and a reference. The API checks again: if it disagrees, its
 * 409 opens the same confirmation with its own words.
 */
export function draftGlobalItem(body: SupportCreateBody): GlobalSupportItem | null {
  const nit = text(body.customer_nit);
  const group = text(body.customer_group);
  const product = text(body.product_sku) || text(body.supplier_sku);
  const category = text(body.product_category);
  const hasCustomer = Boolean(nit || group);
  const hasProduct = Boolean(product || category);
  if (hasCustomer && hasProduct) return null;

  let customer: { kind: string; label: string };
  const branch = text(body.customer_branch_id);
  if (nit && branch) customer = { kind: "sucursal", label: `Sucursal ${nit}-${branch}` };
  else if (group && !nit) customer = { kind: "grupo", label: `Grupo ${group}` };
  else if (nit) customer = { kind: "cliente", label: `Cliente ${nit}` };
  else {
    const parts = [
      ["regional", "Regional", list(body.regionals)],
      ["unidad_negocio", "Unidad", list(body.business_units)],
      ["canal", "Canal", list(body.channels)],
    ].filter(([, , values]) => values.length > 0) as [string, string, string[]][];
    const warehouse = text(body.warehouse) ? ` · Bodega ${text(body.warehouse)}` : "";
    customer =
      parts.length === 0
        ? { kind: "global", label: `Global: todos los clientes${warehouse}` }
        : { kind: parts[0][0], label: parts.map(([, title, values]) => `${title} ${values.join(", ")}`).join(" · ") + warehouse };
  }

  const productScope = product
    ? { kind: "referencia", label: `Ref. ${product}` }
    : category
      ? { kind: "categoria", label: `Categoría ${category}` }
      : { kind: "portafolio", label: body.supplier_code ? "Todo el portafolio del proveedor" : "Todos los productos" };

  const reasons = [
    !hasCustomer &&
      (customer.kind === "global" ? "sin cliente: aplica a todos los clientes" : `sin cliente: aplica a todos los clientes de ${customer.label}`),
    !hasProduct && `sin referencia: aplica a ${productScope.label.toLowerCase()}`,
  ].filter(Boolean);

  return {
    position: 1,
    customer_scope: customer.kind,
    customer_scope_label: customer.label,
    product_scope: productScope.kind,
    product_scope_label: productScope.label,
    warning: `Apoyo global, ${reasons.join(" y ")}`,
  };
}
