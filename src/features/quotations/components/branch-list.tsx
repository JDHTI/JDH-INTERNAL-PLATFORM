"use client";

import { useState } from "react";

import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";

import type { QuotationCustomerBranch } from "../types/quotations.types";

/** The combobox's value for «Todo el NIT»: the parent's empty value, which the combobox reads as nothing chosen. */
const WHOLE_NIT = "__todo_el_nit__";

/**
 * A customer's branches to quote one of them, or the whole NIT: a combobox filtered by typing the
 * branch's code or name (BI, 2026-12-18), so a customer with dozens of branches is not one long
 * list. Each option keeps its second line (city, channel, seller). The empty value is `allLabel`
 * («Todo el NIT»), offered first unless a branch has to be chosen.
 */
export default function BranchList({
  id,
  describedBy,
  branches,
  value,
  onChange,
  allLabel,
  isLoading,
  isError,
  invalid,
}: {
  /** The input's id, for the caller's `<label htmlFor>`. */
  id: string;
  describedBy?: string;
  branches: QuotationCustomerBranch[];
  value: string;
  onChange: (value: string) => void;
  /** Null when the whole NIT is not an option (the branches have different lists or channels). */
  allLabel: string | null;
  isLoading: boolean;
  isError: boolean;
  invalid?: boolean;
}) {
  const toCombo = (next: string) => (next === "" && allLabel !== null ? WHOLE_NIT : next);
  // Its own value, so typing (which clears the choice) does not snap back to «Todo el NIT» mid-word.
  const [picked, setPicked] = useState(() => toCombo(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    // The parent changed it (another customer): follow.
    setSeen(value);
    setPicked(toCombo(value));
  }

  if (isLoading) {
    return <div className="h-9 animate-pulse rounded-md bg-canvas-subtle max-sm:h-11" aria-busy="true" aria-label="Cargando sucursales" />;
  }
  if (isError) {
    return <p className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">No se pudieron cargar las sucursales. Cierra y vuelve a elegir el cliente.</p>;
  }

  const options = [
    ...(allLabel !== null ? [{ value: WHOLE_NIT, label: allLabel, hint: "Aplica el apoyo del NIT y, si no hay, el del grupo." }] : []),
    ...branches.map((branch) => ({
      value: branch.branch_id,
      label: `${branch.branch_id} · ${branch.establishment_name || branch.branch_name || "Sin nombre"}${branch.is_active ? "" : " · inactiva"}`,
      hint: [branch.city, branch.channel, branch.salesperson_name && `Vendedor: ${branch.salesperson_name}`].filter(Boolean).join(" · ") || undefined,
    })),
  ];

  return (
    <SearchableDropdown
        id={id}
        value={picked}
        options={options}
        onValueChange={(next) => {
          setPicked(next);
          // Cleared or typing: the whole NIT when it is an option, else no branch yet.
          const out = next === WHOLE_NIT ? "" : next;
          setSeen(out);
          onChange(out);
        }}
        placeholder={allLabel !== null ? "Código o nombre de la sucursal; vacío, todo el NIT" : "Código o nombre de la sucursal"}
        emptyMessage="Ninguna sucursal coincide."
        clearLabel="Quitar la sucursal"
        invalid={invalid}
        describedBy={describedBy}
      />
  );
}
