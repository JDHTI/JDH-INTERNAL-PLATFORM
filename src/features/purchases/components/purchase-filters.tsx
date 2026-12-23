"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";

import { useInventoryOptions } from "@/features/inventory/hooks/use-inventory";
import type { ProductGroup } from "@/features/inventory/types/inventory.types";
import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import BasePicker, { SUPPLIER_PICKER, type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import type { PurchaseFilters } from "../types/purchases.types";

export const EMPTY_FILTERS: PurchaseFilters = {
  co: "",
  category: "",
  subcategory: "",
  line: "",
  manufacturer: "",
  supplier: "",
  nit: "",
  warehouse: "",
  document: "",
  year: new Date().getFullYear(),
  month: null,
  origin: "",
  reason: "",
};

/** The filters only a table row sets, shown as chips because no field holds them. */
const ROW_ONLY: { key: "nit" | "warehouse" | "document" | "origin" | "reason"; label: string }[] = [
  { key: "nit", label: "NIT" },
  { key: "warehouse", label: "Bodega" },
  { key: "document", label: "Orden" },
  { key: "origin", label: "Origen" },
  { key: "reason", label: "Motivo" },
];

/** Names for values a table row set, which no field lists (a NIT, a supplier the picker never searched). */
export type FilterNames = Partial<Record<keyof PurchaseFilters, string>>;

const SUPPLIER_FILTER: BasePickerConfig = { ...SUPPLIER_PICKER, placeholder: "Proveedor: nombre o código" };

type GroupField = "category" | "subcategory" | "line";
const GROUP_FIELDS: GroupField[] = ["category", "subcategory", "line"];

/** The distinct values of one group field among the groups the other two leave. */
function groupValues(groups: ProductGroup[], filters: PurchaseFilters, field: GroupField) {
  const values = new Set<string>();
  for (const group of groups) {
    const value = group[field];
    if (value && GROUP_FIELDS.every((other) => other === field || filters[other] === "" || group[other] === filters[other])) values.add(value);
  }
  return [...values].sort((a, b) => a.localeCompare(b, "es")).map((value) => ({ value, label: value }));
}

/**
 * The product filters of the purchase views, in the area's order: Subcategoría,
 * Línea, Fabricante, Categoría and Proveedor, with the values of
 * `GET /inventory/options`. The three groups narrow each other both ways. The
 * second row (C.O., period, search) is the view's own. A NIT, a warehouse, an
 * order, an origin or a reason, set only from a table row, shows as a chip.
 */
export default function PurchaseFilterPanel({
  label,
  filters,
  onChange,
  names,
  second,
  onReset,
}: {
  label: string;
  filters: PurchaseFilters;
  onChange: (patch: Partial<PurchaseFilters>) => void;
  names: FilterNames;
  second: React.ReactNode;
  /** Back to the defaults; null when the view already is there. */
  onReset: (() => void) | null;
}) {
  const options = useInventoryOptions();
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const groups = options.data?.groups;
  const categories = useMemo(() => groupValues(groups ?? [], filters, "category"), [groups, filters]);
  const subcategories = useMemo(() => groupValues(groups ?? [], filters, "subcategory"), [groups, filters]);
  const lines = useMemo(() => groupValues(groups ?? [], filters, "line"), [groups, filters]);

  /** A group value; another one already chosen drops if no group has the two together. */
  const changeGroup = (field: GroupField, value: string) => {
    const patch: Partial<PurchaseFilters> = { [field]: value };
    for (const other of GROUP_FIELDS) {
      if (other !== field && value !== "" && filters[other] !== "" && !(groups ?? []).some((group) => group[field] === value && group[other] === filters[other])) {
        patch[other] = "";
      }
    }
    onChange(patch);
  };

  const shownSupplier = filters.supplier
    ? supplier?.value === filters.supplier
      ? supplier
      : { value: filters.supplier, label: names.supplier ?? filters.supplier }
    : null;

  return (
    <FilterPanel
      label={label}
      columns="md:grid-cols-3 2xl:grid-cols-5"
      fields={
        <>
          <OptionFilter label="Subcategoría" allLabel="Subcategoría: todas" value={filters.subcategory} options={subcategories} loading={options.isPending} onChange={(value) => changeGroup("subcategory", value)} />
          <OptionFilter label="Línea" allLabel="Línea: todas" value={filters.line} options={lines} loading={options.isPending} onChange={(value) => changeGroup("line", value)} />
          <OptionFilter
            label="Fabricante"
            allLabel="Fabricante: todos"
            value={filters.manufacturer}
            options={(options.data?.manufacturers ?? []).map((value) => ({ value, label: value }))}
            loading={options.isPending}
            onChange={(manufacturer) => onChange({ manufacturer })}
          />
          <OptionFilter label="Categoría" allLabel="Categoría: todas" value={filters.category} options={categories} loading={options.isPending} onChange={(value) => changeGroup("category", value)} />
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
        </>
      }
      chips={
        <div className="space-y-3">
          {second}
          {ROW_ONLY.some((item) => filters[item.key]) && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Filtros aplicados">
              {ROW_ONLY.filter((item) => filters[item.key]).map((item) => {
                const value = filters[item.key];
                const named = names[item.key];
                // An origin's code («gastos_importacion») says nothing next to its name.
                const text = item.key === "origin" ? `${item.label}: ${named ?? value}` : `${item.label}: ${value}${named && named !== value ? ` · ${named}` : ""}`;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => onChange({ [item.key]: "" })}
                      aria-label={`Quitar el filtro ${text}`}
                      title={text}
                      className="inline-flex h-7 max-w-80 items-center gap-1 rounded-full border border-border-control bg-canvas-subtle pl-2.5 pr-1.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11"
                    >
                      <span className="truncate">{text}</span>
                      <X className="size-3.5 shrink-0 text-text-secondary" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      }
      end={
        onReset && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSupplier(null);
              onReset();
            }}
          >
            Limpiar filtros
          </Button>
        )
      }
    />
  );
}

/** The C.O. dropdown of the second row, its label on top: «Nacional» (every center, the default) or one of the active centers. */
export function CenterFilter({ value, onChange }: { value: string; onChange: (co: string) => void }) {
  const options = useInventoryOptions();
  return (
    <SecondField label="Centro de operación" className="sm:w-56">
      <OptionFilter
        label="Centro de operación"
        allLabel="Nacional"
        value={value}
        options={(options.data?.centers ?? []).map((center) => ({ value: center.code, label: `${center.code} · ${center.name}` }))}
        loading={options.isPending}
        onChange={onChange}
      />
    </SecondField>
  );
}

/** A field of the second row: the label on top and the control under it, so the row lines up with the period's two lists. */
export function SecondField({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("w-full space-y-1", className)}>
      <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
        {label}
      </span>
      {children}
    </div>
  );
}
