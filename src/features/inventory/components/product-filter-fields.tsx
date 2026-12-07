"use client";

import { useMemo, useState } from "react";

import OptionFilter from "@/shared/components/option-filter";
import BasePicker, { SUPPLIER_PICKER, type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";

import { useInventoryOptions } from "../hooks/use-inventory";
import type { ProductGroup } from "../types/inventory.types";

/** The product filters the Ventas e inventarios screens share; empty is every value. */
export interface ProductFilterValues {
  category: string;
  subcategory: string;
  line: string;
  manufacturer: string;
  /** The commercial supplier's code. */
  supplier: string;
  /** The customer's channel. */
  channel: string;
}

const SUPPLIER_FILTER: BasePickerConfig = { ...SUPPLIER_PICKER, placeholder: "Proveedor: nombre o código" };

type GroupField = "category" | "subcategory" | "line";
const GROUP_FIELDS: GroupField[] = ["category", "subcategory", "line"];

function groupValues(groups: ProductGroup[], filters: ProductFilterValues, field: GroupField) {
  const values = new Set<string>();
  for (const group of groups) {
    const value = group[field];
    if (value && GROUP_FIELDS.every((other) => other === field || filters[other] === "" || group[other] === filters[other])) values.add(value);
  }
  return [...values].sort((a, b) => a.localeCompare(b, "es")).map((value) => ({ value, label: value }));
}

/**
 * The first row of filters, in the area's order: Subcategoría, Línea,
 * Categoría, Fabricante, Proveedor and, when the screen measures sales,
 * Canal. Values come from `GET /inventory/options`; the three groups narrow
 * each other both ways, and a value that no longer fits the new one drops.
 */
export default function ProductFilterFields({
  filters,
  onChange,
  supplierName,
  withChannel = true,
}: {
  filters: ProductFilterValues;
  onChange: (patch: Partial<ProductFilterValues>) => void;
  /** The supplier's name when a table row set it, so the picker shows more than the code. */
  supplierName?: string;
  withChannel?: boolean;
}) {
  const options = useInventoryOptions();
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const groups = options.data?.groups;
  const categories = useMemo(() => groupValues(groups ?? [], filters, "category"), [groups, filters]);
  const subcategories = useMemo(() => groupValues(groups ?? [], filters, "subcategory"), [groups, filters]);
  const lines = useMemo(() => groupValues(groups ?? [], filters, "line"), [groups, filters]);

  const changeGroup = (field: GroupField, value: string) => {
    const patch: Partial<ProductFilterValues> = { [field]: value };
    for (const other of GROUP_FIELDS) {
      // Pair by pair, so only the value that clashes with the new one drops.
      if (other !== field && value !== "" && filters[other] !== "" && !(groups ?? []).some((group) => group[field] === value && group[other] === filters[other])) {
        patch[other] = "";
      }
    }
    onChange(patch);
  };

  const shownSupplier = filters.supplier
    ? supplier?.value === filters.supplier
      ? supplier
      : { value: filters.supplier, label: supplierName ?? filters.supplier }
    : null;

  return (
    <>
      <OptionFilter label="Subcategoría" allLabel="Subcategoría: todas" value={filters.subcategory} options={subcategories} loading={options.isPending} onChange={(value) => changeGroup("subcategory", value)} />
      <OptionFilter label="Línea" allLabel="Línea: todas" value={filters.line} options={lines} loading={options.isPending} onChange={(value) => changeGroup("line", value)} />
      <OptionFilter label="Categoría" allLabel="Categoría: todas" value={filters.category} options={categories} loading={options.isPending} onChange={(value) => changeGroup("category", value)} />
      <OptionFilter
        label="Fabricante"
        allLabel="Fabricante: todos"
        value={filters.manufacturer}
        options={(options.data?.manufacturers ?? []).map((value) => ({ value, label: value }))}
        loading={options.isPending}
        onChange={(manufacturer) => onChange({ manufacturer })}
      />
      <BasePicker
        config={SUPPLIER_FILTER}
        hideLabel
        selected={shownSupplier}
        onSelect={(option) => {
          setSupplier(option);
          onChange({ supplier: option.value });
        }}
        onClear={() => {
          setSupplier(null);
          onChange({ supplier: "" });
        }}
      />
      {withChannel && (
        <OptionFilter
          label="Canal"
          allLabel="Canal: todos"
          value={filters.channel}
          options={(options.data?.channels ?? []).map((value) => ({ value, label: value }))}
          loading={options.isPending}
          onChange={(channel) => onChange({ channel })}
        />
      )}
    </>
  );
}
