"use client";

import { useCostCriteria, useCostPermissions } from "../hooks/use-costs";

const percent = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/**
 * «Sumar 0,4 % al precio sugerido», beside a notice button. The figure is BI's cost increment of
 * the Generales lists, read from Costos' «Ajuste de criterios» when the person may see it; without
 * that permission (BI in Maestros, a buyer) the label names it in words instead.
 */
export default function CostIncrementCheck({ checked, onChange, disabled }: { checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  const permissions = useCostPermissions();
  const canRead = permissions.data?.modules["configuracion-costos"]?.can_read === true;
  const criteria = useCostCriteria(canRead);
  const increment = criteria.data?.general_increment;
  const label =
    increment !== null && increment !== undefined && Number.isFinite(Number(increment))
      ? `Sumar ${percent.format(Number((Number(increment) * 100).toFixed(6)))} % al precio sugerido`
      : "Sumar el incremento de costo de listas Generales al precio sugerido";

  return (
    <label
      className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm max-md:min-h-11"
      title="El precio nuevo se calcula con el incremento de costo de las listas Generales que BI fija en su Ajuste de criterios: costo × (1 + incremento) / (1 − margen)"
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-[var(--primary)]"
      />
      {label}
    </label>
  );
}
