"use client";

import CheckField from "./check-field";

/**
 * «Aplica en bodegas promocionales (grupo 23)». Off by default: an order from
 * one of those warehouses then goes at that warehouse's cost, without the support.
 */
export default function PromoCheck({
  checked,
  onChange,
  label = "Aplica en bodegas promocionales (grupo 23)",
  hint = "Sin marcar, un pedido desde una bodega promocional va al costo de esa bodega, sin este apoyo.",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  hint?: string;
}) {
  return <CheckField checked={checked} onChange={onChange} label={label} hint={hint} />;
}
