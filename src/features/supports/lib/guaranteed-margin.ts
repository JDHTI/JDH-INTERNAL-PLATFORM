import { toNumber, type Decimal } from "@/shared/lib/format";

import { formatPct } from "./format";

/**
 * The supplier's minimum margin of a «% Margen Garantizado», as fractions: above -100 % and below
 * the guaranteed optimal margin; 0 and negatives are fine, and it may be left empty (API #187).
 * Null when it is right or not typed. The API checks the same and answers 422 on
 * `supplier_min_margin_pct`.
 */
export function guaranteedMinError(min: unknown, guaranteed: unknown): string | null {
  if (typeof min !== "number") return null;
  if (min <= -1) return "Debe ser mayor que -100 %.";
  if (typeof guaranteed === "number" && min >= guaranteed) return "Debe ser menor que el margen garantizado óptimo.";
  return null;
}

/**
 * The guaranteed optimal margin itself (the «Valor apoyo», a fraction): from 0 to under 100 %,
 * and with no minimum of its own it has to stay above the general «Mínimo apoyado por
 * proveedor». The API answers the same 422 on `supplier_value`.
 */
export function guaranteedValueError(value: unknown, min: unknown, general: Decimal | null | undefined): string | null {
  if (typeof value !== "number") return null;
  if (value < 0 || value >= 1) return "Va de 0 a 99,99 %.";
  const floor = toNumber(general);
  if (typeof min !== "number" && floor !== null && value <= floor) {
    return `Sin margen mínimo propio debe ser mayor que el Mínimo apoyado por proveedor (${formatPct(floor)}), o escribe el margen mínimo camarón.`;
  }
  return null;
}
