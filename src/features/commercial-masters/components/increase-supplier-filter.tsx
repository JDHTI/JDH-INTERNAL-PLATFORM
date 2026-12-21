"use client";

import { useId, useMemo } from "react";

import { Field } from "@/shared/components/ui/field";
import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";

import { FILTER_LOADING, FILTER_TEXTS, supplierOptionLabel } from "../config/filter-texts";
import type { SupplierOption } from "../types/price-increases.types";

const WORDS = FILTER_TEXTS.supplier;

/**
 * The commercial supplier of the history and the analysis, picked from the
 * suppliers that have references there: typing narrows the list, it never
 * becomes a filter on its own. Empty is every supplier.
 */
export default function IncreaseSupplierFilter({
  suppliers,
  value,
  onChange,
  disabled = false,
  className = "w-full sm:w-72",
}: {
  suppliers: SupplierOption[] | undefined;
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  /** Width: fixed beside other controls; `w-full` in a grid cell. */
  className?: string;
}) {
  const id = useId();
  const options = useMemo(
    () => (suppliers ?? []).map((item) => ({ value: item.code, label: supplierOptionLabel(item.code, item.name) })),
    [suppliers]
  );
  return (
    <Field label={WORDS.label} htmlFor={id} className={className}>
      <SearchableDropdown
        id={id}
        value={value}
        options={options}
        onValueChange={onChange}
        placeholder={suppliers ? WORDS.all : FILTER_LOADING}
        emptyMessage={WORDS.noMatch}
        clearLabel={WORDS.clear}
        disabled={disabled || !suppliers}
      />
    </Field>
  );
}
