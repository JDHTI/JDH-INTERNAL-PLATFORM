"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import BasePicker, { CUSTOMER_PICKER, type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker } from "@/shared/components/ui/date-range-picker";
import { Input } from "@/shared/components/ui/input";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { toIso } from "@/shared/lib/iso-date";

import { useServiceLevelOptions, useServiceLevelReasons } from "../hooks/use-service-level";
import { CLASS_OPTIONS, SUPPLY_TYPE_OPTIONS } from "../lib/format";
import type { Choice, ServiceLevelFilters } from "../types/service-level.types";

export const EMPTY_FILTERS: ServiceLevelFilters = {
  since: "",
  until: "",
  co: "",
  warehouse: "",
  supplier: "",
  seller: "",
  customer: "",
  q: "",
  reason: "",
  responsible: "",
  product_class: "",
  customer_class: "",
  supply_type: "",
  sku: "",
};

/** What each filter is called in its chip. */
const FILTER_LABELS: Record<Exclude<keyof ServiceLevelFilters, "since" | "until">, string> = {
  q: "Búsqueda",
  co: "C.O.",
  warehouse: "Bodega",
  supplier: "Proveedor",
  seller: "Vendedor",
  customer: "Cliente",
  reason: "Motivo",
  responsible: "Responsable",
  product_class: "Clase de producto",
  customer_class: "Clase de cliente",
  supply_type: "Tipo de producto",
  sku: "Referencia",
};

/** Names for filters set from a table row, whose dropdown may not list the value (a customer, a reference). */
export type FilterNames = Partial<Record<keyof ServiceLevelFilters, string>>;

const CUSTOMER_FILTER: BasePickerConfig = { ...CUSTOMER_PICKER, placeholder: "Cliente: nombre o NIT" };

const choices = (items: Choice[] | undefined) =>
  (items ?? []).map((item) => ({ value: item.code, label: item.name && item.name !== item.code ? `${item.code} · ${item.name}` : item.code }));

/** Whether anything besides the period narrows the lines. */
export function hasFilters(filters: ServiceLevelFilters): boolean {
  return (Object.keys(EMPTY_FILTERS) as (keyof ServiceLevelFilters)[]).some((key) => key !== "since" && key !== "until" && filters[key] !== "");
}

/**
 * The filters both views share. The period is the day SIESA closed the order as fulfilled, the current
 * month until someone picks another; the C.O., warehouse, supplier and seller
 * dropdowns list the period's own, and changing the period starts them over.
 * Every filter in use is also a chip that takes it off, including the
 * reference, which only a table row sets.
 */
export default function ServiceLevelFilterPanel({
  filters,
  onChange,
  period,
  names = {},
  chips,
  end,
}: {
  filters: ServiceLevelFilters;
  onChange: (next: ServiceLevelFilters) => void;
  /** The period the API answered, shown while no other is picked. */
  period: { since: string; until: string } | null;
  names?: FilterNames;
  chips?: React.ReactNode;
  end?: React.ReactNode;
}) {
  const options = useServiceLevelOptions(filters.since, filters.until);
  const reasons = useServiceLevelReasons();
  // The picker keeps the customer's name; the filter only carries the NIT.
  const [customer, setCustomer] = useState<AutocompleteOption | null>(null);
  const shownCustomer = filters.customer === "" ? null : customer?.value === filters.customer ? customer : { value: filters.customer, label: filters.customer };

  const set = (patch: Partial<ServiceLevelFilters>) => onChange({ ...filters, ...patch });
  const loading = options.isPending;

  const reasonOptions = useMemo(
    () => [{ value: "none", label: "Sin motivo" }, ...(reasons.data ?? []).map((reason) => ({ value: reason.id, label: reason.name }))],
    [reasons.data]
  );
  const responsibleOptions = useMemo(
    () => (options.data?.responsibles ?? []).map((name) => ({ value: name, label: name })),
    [options.data]
  );

  const valueName = (key: keyof typeof FILTER_LABELS, value: string): string => {
    const named = (items: Choice[] | undefined) => items?.find((item) => item.code === value)?.name;
    switch (key) {
      case "co":
        return named(options.data?.cos) ?? names.co ?? value;
      case "warehouse":
        return named(options.data?.warehouses) ?? names.warehouse ?? value;
      case "supplier":
        return named(options.data?.suppliers) ?? names.supplier ?? value;
      case "seller":
        return named(options.data?.sellers) ?? names.seller ?? value;
      case "customer":
        return (customer?.value === value ? customer.label : null) ?? names.customer ?? value;
      case "reason":
        return value === "none" ? "Sin motivo" : (reasons.data?.find((reason) => reason.id === value)?.name ?? names.reason ?? value);
      case "sku":
        return names.sku ?? value;
      default:
        return value;
    }
  };
  // The search already shows in its own box.
  const active = (Object.keys(FILTER_LABELS) as (keyof typeof FILTER_LABELS)[]).filter((key) => key !== "q" && filters[key] !== "");

  return (
    <FilterPanel
      label="Filtros de nivel de servicio"
      columns="md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"
      fields={
        <>
          <DateRangePicker
            value={filters.since ? { from: filters.since, to: filters.until } : period ? { from: period.since, to: period.until } : {}}
            max={toIso(new Date())}
            label="Fecha de cumplido"
            placeholder="Mes actual"
            onChange={(next) =>
              set({
                // Clearing the period goes back to the current month.
                since: next.from && next.to ? next.from : "",
                until: next.from && next.to ? next.to : "",
                co: "",
                warehouse: "",
                supplier: "",
                seller: "",
              })
            }
          />
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
            <Input
              type="search"
              value={filters.q}
              onChange={(event) => set({ q: event.target.value })}
              placeholder="Referencia, descripción o pedido"
              aria-label="Buscar por referencia, descripción o documento del pedido"
              className="pl-9"
            />
          </div>
          <OptionFilter label="Centro de operación" allLabel="Todos los C.O." value={filters.co} options={choices(options.data?.cos)} loading={loading} onChange={(co) => set({ co })} />
          <OptionFilter
            label="Bodega"
            allLabel="Todas las bodegas"
            value={filters.warehouse}
            options={choices(options.data?.warehouses)}
            loading={loading}
            onChange={(warehouse) => set({ warehouse })}
          />
          <OptionFilter
            label="Proveedor"
            allLabel="Todos los proveedores"
            value={filters.supplier}
            options={choices(options.data?.suppliers)}
            loading={loading}
            onChange={(supplier) => set({ supplier })}
          />
          <OptionFilter
            label="Vendedor"
            allLabel="Todos los vendedores"
            value={filters.seller}
            options={(options.data?.sellers ?? []).map((seller) => ({ value: seller.code, label: seller.name || seller.code }))}
            loading={loading}
            onChange={(seller) => set({ seller })}
          />
          <BasePicker
            config={CUSTOMER_FILTER}
            hideLabel
            selected={shownCustomer}
            onSelect={(option) => {
              setCustomer(option);
              set({ customer: option?.value ?? "" });
            }}
            onClear={() => {
              setCustomer(null);
              set({ customer: "" });
            }}
          />
          <OptionFilter
            label="Motivo"
            allLabel="Todos los motivos"
            value={filters.reason}
            options={reasonOptions}
            loading={reasons.isPending}
            onChange={(reason) => set({ reason })}
          />
          <OptionFilter
            label="Responsable"
            allLabel="Todos los responsables"
            value={filters.responsible}
            options={responsibleOptions}
            loading={loading}
            onChange={(responsible) => set({ responsible })}
          />
          <OptionFilter
            label="Clase del producto"
            allLabel="Producto: toda clase"
            value={filters.product_class}
            options={CLASS_OPTIONS}
            loading={false}
            onChange={(next) => set({ product_class: next as ServiceLevelFilters["product_class"] })}
          />
          <OptionFilter
            label="Clase del cliente"
            allLabel="Cliente: toda clase"
            value={filters.customer_class}
            options={CLASS_OPTIONS}
            loading={false}
            onChange={(next) => set({ customer_class: next as ServiceLevelFilters["customer_class"] })}
          />
          <OptionFilter
            label="Tipo de producto"
            allLabel="MTS y MTO"
            value={filters.supply_type}
            options={SUPPLY_TYPE_OPTIONS}
            loading={false}
            onChange={(next) => set({ supply_type: next as ServiceLevelFilters["supply_type"] })}
          />
        </>
      }
      chips={
        (chips || active.length > 0) && (
          <>
            {chips}
            {active.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Filtros aplicados">
                {active.map((key) => {
                  const text = `${FILTER_LABELS[key]}: ${valueName(key, filters[key])}`;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => set({ [key]: "" })}
                        aria-label={`Quitar el filtro ${text}`}
                        title={text}
                        className="inline-flex h-7 max-w-72 items-center gap-1 rounded-full border border-border-control bg-canvas-subtle pl-2.5 pr-1.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11"
                      >
                        <span className="truncate">{text}</span>
                        <X className="size-3.5 shrink-0 text-text-secondary" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )
      }
      end={
        <>
          {end}
          {hasFilters(filters) && (
            <Button variant="ghost" size="sm" onClick={() => onChange({ ...EMPTY_FILTERS, since: filters.since, until: filters.until })}>
              Limpiar filtros
            </Button>
          )}
        </>
      }
    />
  );
}
