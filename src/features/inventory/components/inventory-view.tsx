"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CloudOff, RefreshCw } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import BasePicker, { SUPPLIER_PICKER, type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import StatePanel from "@/shared/components/state-panel";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useInventoryOptions, useInventorySummary } from "../hooks/use-inventory";
import { BREAKDOWNS, DEFAULT_SEGMENTS, formatDay, formatTaken } from "../lib/format";
import type { Breakdown, GroupRow, InventoryFilters, ItemGrain, ItemStatus, ProductGroup, Segment } from "../types/inventory.types";
import InventoryItems from "./inventory-items";
import SummaryTable from "./summary-table";
import WarehousePicker from "./warehouse-picker";

const DEFAULTS: InventoryFilters = {
  co: "",
  category: "",
  subcategory: "",
  line: "",
  manufacturer: "",
  supplier: "",
  channel: "",
  segments: DEFAULT_SEGMENTS,
  warehouses: [],
  window_days: 90,
  overstock_days: 60,
  basis: "calendario",
};

const WINDOW_SUGGESTIONS = [30, 60, 90, 180];
const MAX_WINDOW = 365;
const SEGMENT_FALLBACK: Record<Segment, string> = { bp: "BP", bsp: "BSP", promocional: "Promocionales", otras: "Otras" };
const SUPPLIER_FILTER: BasePickerConfig = { ...SUPPLIER_PICKER, placeholder: "Proveedor: nombre o código" };

const isDefault = (filters: InventoryFilters) => JSON.stringify(filters) === JSON.stringify(DEFAULTS);

type GroupField = "category" | "subcategory" | "line";
const GROUP_FIELDS: GroupField[] = ["category", "subcategory", "line"];

/** Whether a product group fits every group filter in use but the one asked about. */
function fits(group: ProductGroup, filters: InventoryFilters, except: GroupField | null): boolean {
  return GROUP_FIELDS.every((field) => field === except || filters[field] === "" || group[field] === filters[field]);
}

/** The distinct values of one field among the groups the other two filters leave. */
function groupValues(groups: ProductGroup[], filters: InventoryFilters, field: GroupField) {
  const values = new Set<string>();
  for (const group of groups) {
    const value = group[field];
    if (value && fits(group, filters, field)) values.add(value);
  }
  return [...values].sort((a, b) => a.localeCompare(b, "es")).map((value) => ({ value, label: value }));
}

/** The product filter each product breakdown's row stands for. */
const PRODUCT_FILTER: Partial<Record<Breakdown, keyof InventoryFilters>> = {
  categoria: "category",
  subcategoria: "subcategory",
  linea: "line",
  fabricante: "manufacturer",
  proveedor: "supplier",
};

interface Detail {
  filters: InventoryFilters;
  grain: ItemGrain;
  title: string;
  status: ItemStatus | "";
}

/**
 * The references behind a row: the table's filters plus the row's own. A
 * warehouse's row counts that warehouse alone, a reference per warehouse; the
 * total keeps the filters as they are. Null for a row without a value
 * («Sin categoría»), which no filter can name.
 */
function detailOf(filters: InventoryFilters, by: Breakdown, row: GroupRow, total: boolean, status: ItemStatus | "", title: string): Detail | null {
  if (total) return { filters, grain: by === "bodega" ? "bodega" : "co", title, status };
  if (row.key === null) return null;
  if (by === "co") return { filters: { ...filters, co: row.key }, grain: "co", title, status };
  if (by === "bodega") return { filters: { ...filters, segments: [], warehouses: [row.key] }, grain: "bodega", title, status };
  const field = PRODUCT_FILTER[by];
  return field ? { filters: { ...filters, [field]: row.key }, grain: "co", title, status } : null;
}

/**
 * Inventarios: the stock today against the cost of its sales in a window of
 * days, by C.O., warehouse or product group. The table opens the references
 * behind any of its rows and figures.
 */
export default function InventoryView() {
  const [filters, setFilters] = useState<InventoryFilters>(DEFAULTS);
  const [by, setBy] = useState<Breakdown>("co");
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  // The row opened, kept as the row and its breakdown so the detail follows later filter changes.
  const [detail, setDetail] = useState<{ by: Breakdown; row: GroupRow; total: boolean; status: ItemStatus | ""; title: string } | null>(null);
  const options = useInventoryOptions();
  // The two day fields ask while typing: the request waits for the number to settle.
  const applied = useDebouncedValue(filters, 350);
  const query = useInventorySummary(applied, by);
  const summary = query.data;
  const detailRef = useRef<HTMLDivElement>(null);

  const change = (patch: Partial<InventoryFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const reset = () => {
    setFilters(DEFAULTS);
    setSupplier(null);
  };

  /** A product group value; the other two drop out if no group has the three together. */
  const changeGroup = (field: GroupField, value: string) => {
    const next = { ...filters, [field]: value };
    const known = options.data?.groups ?? [];
    for (const other of GROUP_FIELDS) {
      // Checked pair by pair, so only the value that clashes with the new one drops.
      if (other !== field && value !== "" && next[other] !== "" && !known.some((group) => group[field] === value && group[other] === next[other])) next[other] = "";
    }
    setFilters(next);
  };

  const groups = options.data?.groups;
  const categories = useMemo(() => groupValues(groups ?? [], filters, "category"), [groups, filters]);
  const subcategories = useMemo(() => groupValues(groups ?? [], filters, "subcategory"), [groups, filters]);
  const lines = useMemo(() => groupValues(groups ?? [], filters, "line"), [groups, filters]);
  const segmentLabels = useMemo(() => {
    const labels = { ...SEGMENT_FALLBACK };
    for (const segment of options.data?.segments ?? []) labels[segment.code] = segment.label;
    return labels;
  }, [options.data]);

  const open = (row: GroupRow, total: boolean, status: ItemStatus | "", title: string) => setDetail({ by, row, total, status, title });
  const shown = detail ? detailOf(applied, detail.by, detail.row, detail.total, detail.status, detail.title) : null;
  // The detail opens below the table: bring it into view once it is there.
  useEffect(() => {
    if (detail) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [detail]);

  return (
    <div className="space-y-4">
      <FilterPanel
        label="Filtros de inventarios"
        columns="md:grid-cols-3 2xl:grid-cols-6"
        fields={
          <>
            <OptionFilter
              label="Subcategoría"
              allLabel="Subcategoría: todas"
              value={filters.subcategory}
              options={subcategories}
              loading={options.isPending}
              onChange={(value) => changeGroup("subcategory", value)}
            />
            <OptionFilter label="Línea" allLabel="Línea: todas" value={filters.line} options={lines} loading={options.isPending} onChange={(value) => changeGroup("line", value)} />
            <OptionFilter
              label="Categoría"
              allLabel="Categoría: todas"
              value={filters.category}
              options={categories}
              loading={options.isPending}
              onChange={(value) => changeGroup("category", value)}
            />
            <OptionFilter
              label="Fabricante"
              allLabel="Fabricante: todos"
              value={filters.manufacturer}
              options={(options.data?.manufacturers ?? []).map((value) => ({ value, label: value }))}
              loading={options.isPending}
              onChange={(manufacturer) => change({ manufacturer })}
            />
            <BasePicker
              config={SUPPLIER_FILTER}
              hideLabel
              selected={filters.supplier ? (supplier ?? { value: filters.supplier, label: filters.supplier }) : null}
              onSelect={(option) => {
                setSupplier(option);
                change({ supplier: option.value });
              }}
              onClear={() => {
                setSupplier(null);
                change({ supplier: "" });
              }}
            />
            <OptionFilter
              label="Canal"
              allLabel="Canal: todos"
              value={filters.channel}
              options={(options.data?.channels ?? []).map((value) => ({ value, label: value }))}
              loading={options.isPending}
              onChange={(channel) => change({ channel })}
            />
          </>
        }
        chips={
          // Every field of this row: its label on top, then a 36 px control, so they line up.
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            <Field label="Centro de operación" className="w-full sm:w-56">
              <OptionFilter
                label="Centro de operación"
                allLabel="Nacional"
                value={filters.co}
                options={(options.data?.centers ?? []).map((center) => ({ value: center.code, label: `${center.code} · ${center.name}` }))}
                loading={options.isPending}
                onChange={(co) => change({ co })}
              />
            </Field>
            <DaysField
              label="Ventana de venta"
              value={filters.window_days}
              max={MAX_WINDOW}
              suggestions={WINDOW_SUGGESTIONS}
              onChange={(window_days) => change({ window_days })}
            />
            <DaysField label="Sobreinventario desde" value={filters.overstock_days} max={9999} onChange={(overstock_days) => change({ overstock_days })} />
            <Field label="Días">
              <Segmented
                label="Días"
                value={filters.basis}
                options={[
                  { value: "calendario", label: "Calendario" },
                  { value: "habiles", label: "Hábiles", title: "Lunes a sábado, sin festivos de Colombia" },
                ]}
                onChange={(basis) => change({ basis })}
              />
            </Field>
            <div className="w-full">
              <WarehousePicker
                value={{ segments: filters.segments, warehouses: filters.warehouses }}
                options={options.data?.warehouses ?? []}
                labels={segmentLabels}
                co={filters.co}
                onChange={(next) => change(next)}
              />
            </div>
          </div>
        }
        end={
          !isDefault(filters) && (
            <Button variant="ghost" size="sm" onClick={reset} title="Vuelve a los valores por defecto: Nacional, 90 días, sobreinventario desde 60 y sin promocionales">
              Limpiar filtros
            </Button>
          )
        }
      />
      {filters.channel && (
        <p className="text-xs text-text-secondary">
          El canal solo filtra la venta: los días dicen cuánto dura todo el inventario al ritmo de venta de {filters.channel}.
        </p>
      )}

      {!summary && !query.isError ? (
        <div className="h-80 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el inventario" />
      ) : !summary ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudo leer el inventario"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)} La consulta se hace en vivo contra el DWH; si estaba ocupado, reintenta en un momento.
        </StatePanel>
      ) : (
        <section aria-label="Inventario" className={cn("space-y-2", query.isFetching && "opacity-60")}>
          {query.isError && (
            <p role="alert" className="text-sm text-danger">
              No se pudo actualizar con los filtros nuevos: {errorMessage(query.error)}{" "}
              <button type="button" className="underline" onClick={() => query.refetch()}>
                Reintentar
              </button>
            </p>
          )}
          <SummaryTable
            summary={summary}
            filters={applied}
            segmentLabels={segmentLabels}
            totalName={applied.co ? `${applied.co} · ${options.data?.centers.find((center) => center.code === applied.co)?.name ?? ""}`.trim() : "Nacional"}
            onOpen={open}
            breakdowns={
              <div role="group" aria-label="Ver por" className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-text-secondary">Ver por</span>
                {BREAKDOWNS.map((item) => (
                  <ToggleChip key={item.key} active={by === item.key} onClick={() => setBy(item.key)}>
                    {item.label}
                  </ToggleChip>
                ))}
              </div>
            }
          />
          <p className="text-xs text-text-secondary">
            Ventana: {formatDay(summary.window.since)} – {formatDay(summary.window.until)} ({summary.window.calendar_days} días calendario,{" "}
            {summary.window.working_days} hábiles)
            {summary.stock_taken_at && <> · foto de inventario {formatTaken(summary.stock_taken_at)}</>}
          </p>
        </section>
      )}

      {shown && (
        <div ref={detailRef} className="scroll-mt-4">
          <InventoryItems
            key={`${shown.title}-${shown.status}`}
            filters={shown.filters}
            grain={shown.grain}
            title={shown.title}
            initialStatus={shown.status}
            onClose={() => setDetail(null)}
          />
        </div>
      )}
    </div>
  );
}

/** A number of days: the typed text stays while it is not a valid number, and only a valid one reaches the filters. */
function DaysField({
  label,
  value,
  max,
  suggestions = [],
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  suggestions?: number[];
  onChange: (next: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const [last, setLast] = useState(value);
  // A value set from outside (a suggestion, «Limpiar filtros») replaces what was typed.
  if (value !== last) {
    setLast(value);
    setText(String(value));
  }
  const parsed = Number(text);
  const invalid = text !== "" && (!Number.isInteger(parsed) || parsed < 1 || parsed > max);

  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            value={text}
            aria-label={`${label}, en días`}
            aria-invalid={invalid || undefined}
            className="w-24 pr-10 tabular-nums"
            onChange={(event) => {
              const next = event.target.value;
              setText(next);
              const number = Number(next);
              if (next !== "" && Number.isInteger(number) && number >= 1 && number <= max) {
                setLast(number);
                onChange(number);
              }
            }}
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-text-secondary" aria-hidden="true">
            días
          </span>
        </div>
        {suggestions.length > 0 && (
          <Segmented
            label={`${label}: atajos`}
            value={suggestions.includes(value) ? String(value) : ""}
            options={suggestions.map((days) => ({ value: String(days), label: String(days) }))}
            onChange={(days) => onChange(Number(days))}
          />
        )}
      </div>
      {invalid && <p className="text-xs text-danger">Entre 1 y {max}.</p>}
    </Field>
  );
}

/** A filter of the second row: the label on top, the control under it. */
function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1", className)}>
      <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
        {label}
      </span>
      {children}
    </div>
  );
}

/** One choice among a few, in a single 36 px box like the inputs beside it. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string; title?: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-9 items-stretch rounded-md border border-border-control p-0.5 max-md:h-11">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          title={option.title}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-sm px-2.5 text-sm font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
            value === option.value ? "bg-primary text-text-on-primary" : "hover:bg-canvas-subtle"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
