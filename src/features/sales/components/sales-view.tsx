"use client";

import { useMemo, useState } from "react";
import { CloudOff, RefreshCw, TriangleAlert, X } from "lucide-react";

import ProductFilterFields from "@/features/inventory/components/product-filter-fields";
import WarehousePicker from "@/features/inventory/components/warehouse-picker";
import { useInventoryOptions } from "@/features/inventory/hooks/use-inventory";
import { SEGMENT_ORDER } from "@/features/inventory/lib/format";
import type { Segment } from "@/features/inventory/types/inventory.types";
import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker } from "@/shared/components/ui/date-range-picker";
import { Switch } from "@/shared/components/ui/switch";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useSalesSummary } from "../hooks/use-sales";
import { formatDay, formatMillions, formatMonthName, formatPeriod, formatShare } from "../lib/format";
import type { Grain, SalesFilters } from "../types/sales.types";
import SalesBreakdownTable, { type FilterNames } from "./sales-breakdown";

const DEFAULTS: SalesFilters = {
  since: "",
  until: "",
  co: "",
  // Every warehouse, as the API counts with none chosen; the picker always keeps one.
  segments: SEGMENT_ORDER,
  warehouses: [],
  category: "",
  subcategory: "",
  line: "",
  manufacturer: "",
  supplier: "",
  channel: "",
  reference: "",
  discounts: "excluir",
};

const SEGMENT_FALLBACK: Record<Segment, string> = { bp: "BP", bsp: "BSP", promocional: "Promocionales", otras: "Otras" };
const GRAINS: { key: Grain; label: string }[] = [
  { key: "dia", label: "Día" },
  { key: "mes", label: "Mes" },
  { key: "anio", label: "Año" },
];
const PERIOD_COLUMN: Record<Grain, string> = { dia: "Día", mes: "Mes", anio: "Año" };

/**
 * Ventas y márgenes: the sale, its cost and the gross margin before VAT, by
 * day, month or year, and by C.O., warehouse, product group, channel or
 * reference. A row of the breakdown narrows the whole screen to it.
 */
export default function SalesView() {
  const [filters, setFilters] = useState<SalesFilters>(DEFAULTS);
  const [names, setNames] = useState<FilterNames>({});
  const [grain, setGrain] = useState<Grain>("mes");
  const options = useInventoryOptions();
  const query = useSalesSummary(filters, grain);
  const summary = query.data;

  const change = (patch: Partial<SalesFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const drill = (patch: Partial<SalesFilters>, named: FilterNames) => {
    change(patch);
    setNames((current) => ({ ...current, ...named }));
  };
  const atDefault = JSON.stringify(filters) === JSON.stringify(DEFAULTS);
  const reset = () => {
    setFilters(DEFAULTS);
    setNames({});
  };
  const segmentLabels = useMemo(() => {
    const labels = { ...SEGMENT_FALLBACK };
    for (const segment of options.data?.segments ?? []) labels[segment.code] = segment.label;
    return labels;
  }, [options.data]);

  // The range shown: the one picked, or the API's default it answered with (January 1 to today).
  const today = toIso(new Date());
  const shownRange = filters.since
    ? { from: filters.since, to: filters.until }
    : summary
      ? { from: summary.filters.since, to: summary.filters.until }
      : {};

  const margin = summary?.totals.margin_pct ?? null;

  return (
    <div className="space-y-4">
      <FilterPanel
        label="Filtros de ventas y márgenes"
        columns="md:grid-cols-3 2xl:grid-cols-6"
        fields={<ProductFilterFields filters={filters} onChange={change} supplierName={names.supplier} />}
        chips={
          <div className="space-y-3">
            {/* Every field: its label on top, then a 36 px control, so they line up. */}
            <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
              <div className="w-full space-y-1 sm:w-56">
                <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
                  Centro de operación
                </span>
                <OptionFilter
                  label="Centro de operación"
                  allLabel="Nacional"
                  value={filters.co}
                  options={(options.data?.centers ?? []).map((center) => ({ value: center.code, label: `${center.code} · ${center.name}` }))}
                  loading={options.isPending}
                  onChange={(co) => change({ co })}
                />
              </div>
              <div className="w-full space-y-1 sm:w-72">
                <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
                  Fecha
                </span>
                {/* Clearing the range goes back to the API's default, January 1 to today. */}
                <DateRangePicker
                  label="Fecha de la venta"
                  value={shownRange}
                  max={today}
                  placeholder="Del 1 de enero a hoy"
                  onChange={(next) => change({ since: next.from ?? "", until: next.to ?? "" })}
                />
              </div>
              <div className="space-y-1">
                <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
                  Descuentos comerciales
                </span>
                <label
                  className="flex h-9 items-center gap-2 text-sm max-md:h-11"
                  title="El artículo de descuentos comerciales no es venta comercial: va al PyG como gasto. Inclúyelo para cuadrar con el tablero del área."
                >
                  <Switch checked={filters.discounts === "incluir"} onCheckedChange={(on) => change({ discounts: on ? "incluir" : "excluir" })} />
                  Incluir NC530535
                </label>
              </div>
            </div>
            <WarehousePicker
              value={{ segments: filters.segments, warehouses: filters.warehouses }}
              options={options.data?.warehouses ?? []}
              labels={segmentLabels}
              co={filters.co}
              onChange={(next) => change(next)}
            />
            {filters.reference && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Filtros aplicados">
                <li>
                  <button
                    type="button"
                    onClick={() => change({ reference: "" })}
                    aria-label={`Quitar el filtro de la referencia ${filters.reference}`}
                    className="inline-flex h-7 max-w-80 items-center gap-1 rounded-full border border-border-control bg-canvas-subtle pl-2.5 pr-1.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11"
                  >
                    <span className="truncate">Referencia: {names.reference ?? filters.reference}</span>
                    <X className="size-3.5 shrink-0 text-text-secondary" aria-hidden="true" />
                  </button>
                </li>
              </ul>
            )}
          </div>
        }
        end={
          !atDefault && (
            <Button variant="ghost" size="sm" onClick={reset} title="Vuelve al año en curso, nacional, todas las bodegas y sin descuentos comerciales">
              Limpiar filtros
            </Button>
          )
        }
      />

      {!summary && !query.isError ? (
        <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las ventas" />
      ) : !summary ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron leer las ventas"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : (
        <div className={cn("space-y-4", query.isFetching && "opacity-60")}>
          {query.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(query.error)}
            </p>
          )}
          {summary.missing_months.length > 0 && (
            <p role="status" className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              <span>
                Meses sin copiar todavía: {summary.missing_months.map(formatMonthName).join(", ")}. Las cifras del rango no los incluyen.
              </span>
            </p>
          )}
          <p className="text-xs text-text-secondary">
            Antes de IVA · {filters.discounts === "incluir" ? "con" : "sin"} descuentos comerciales
            {summary.copied_until && <> · datos copiados hasta el {formatDay(summary.copied_until)}</>}
          </p>

          <dl className="grid gap-2 sm:grid-cols-3">
            <Card label="Venta" value={formatMillions(summary.totals.sales)} />
            <Card label="Venta a costo" value={formatMillions(summary.totals.cost)} />
            <Card label="Margen bruto" value={formatMillions(summary.totals.margin)}>
              {formatShare(margin)} sobre la venta
            </Card>
          </dl>

          <section aria-label="Ventas por período" className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Por período</h2>
              <div role="group" aria-label="Período" className="flex gap-2">
                {GRAINS.map((item) => (
                  <ToggleChip key={item.key} active={grain === item.key} onClick={() => setGrain(item.key)}>
                    {item.label}
                  </ToggleChip>
                ))}
              </div>
            </header>
            <div className="max-h-[28rem] overflow-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <caption className="sr-only">Venta, venta a costo y margen bruto por {PERIOD_COLUMN[grain].toLowerCase()}</caption>
                <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <th scope="col" className="px-3 py-2">{PERIOD_COLUMN[grain]}</th>
                    <th scope="col" className="px-3 py-2 text-right">Venta</th>
                    <th scope="col" className="px-3 py-2 text-right">Venta a costo</th>
                    <th scope="col" className="px-3 py-2 text-right">Margen bruto</th>
                    <th scope="col" className="px-3 py-2 text-right">% margen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.periods.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-text-secondary">
                        Sin ventas con estos filtros.
                      </td>
                    </tr>
                  ) : (
                    summary.periods.map((period) => (
                      <tr key={period.period}>
                        <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-normal">
                          {formatPeriod(period.period, grain)}
                        </th>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatMillions(period.sales)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatMillions(period.cost)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatMillions(period.margin)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatShare(period.margin_pct)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 border-t-2 border-border-control bg-canvas-subtle font-semibold">
                  <tr>
                    <th scope="row" className="px-3 py-2 text-left">
                      Total
                    </th>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatMillions(summary.totals.sales)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatMillions(summary.totals.cost)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatMillions(summary.totals.margin)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatShare(summary.totals.margin_pct)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <SalesBreakdownTable filters={filters} onDrill={drill} />
        </div>
      )}
    </div>
  );
}

function Card({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface p-3">
      <dt className="text-xs font-medium text-text-secondary">{label}</dt>
      <dd className="mt-1 space-y-0.5">
        <span className="block text-2xl font-semibold tabular-nums">{value}</span>
        {children && <span className="block text-xs text-text-secondary">{children}</span>}
      </dd>
    </div>
  );
}
