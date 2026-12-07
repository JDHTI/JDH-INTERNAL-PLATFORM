"use client";

import { useState } from "react";

import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { cn } from "@/shared/lib/utils";

import { SEGMENT_ORDER, formatCount, formatDays, formatMillions } from "../lib/format";
import type { CenterRow, InventoryFilters, InventorySummary, ItemStatus, Segment } from "../types/inventory.types";

const th = "px-3 py-2 align-bottom";
const td = "px-3 py-2 text-right tabular-nums";

/**
 * The area's table: stock, the cost of the window's sales, the days it lasts
 * and the references out of stock, overstocked and without sales, one row per
 * C.O. and the national total last. A C.O. or any count opens its references.
 */
export default function SummaryTable({
  summary,
  filters,
  segmentLabels,
  onOpen,
}: {
  summary: InventorySummary;
  filters: InventoryFilters;
  segmentLabels: Record<Segment, string>;
  onOpen: (co: string, status: ItemStatus | "") => void;
}) {
  const [bySegment, setBySegment] = useState(false);
  const windowDays = summary.window.calendar_days;
  const daysLabel = filters.basis === "habiles" ? "hábiles" : "calendario";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Inventario por C.O.</h2>
        <ToggleChip active={bySegment} onClick={() => setBySegment(!bySegment)} title="Muestra el inventario de cada segmento de bodega, elegido o no">
          Inventario por segmento
        </ToggleChip>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className={cn("w-full text-left text-sm", bySegment ? "min-w-[78rem]" : "min-w-[58rem]")}>
          <caption className="sr-only">Inventario, venta a costo y días de inventario por centro de operación, con el total nacional al final</caption>
          <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" className={th}>C.O.</th>
              {bySegment &&
                SEGMENT_ORDER.map((segment) => (
                  <th key={segment} scope="col" className={cn(th, "text-right", !filters.segments.includes(segment) && "italic")}>
                    {segmentLabels[segment]}
                    {!filters.segments.includes(segment) && <span className="block normal-case tracking-normal">no cuenta</span>}
                  </th>
                ))}
              <th scope="col" className={cn(th, "text-right")} title="El inventario a costo de los segmentos elegidos">
                Inventario vendible
              </th>
              <th scope="col" className={cn(th, "text-right")}>
                Venta a costo ({formatCount(windowDays)} días)
              </th>
              <th scope="col" className={cn(th, "text-right")} title={`Inventario ÷ venta a costo diaria, en días ${daysLabel}`}>
                Días de inventario
                <span className="block normal-case tracking-normal">{daysLabel}</span>
              </th>
              <th scope="col" className={cn(th, "text-right")}>Agotadas con venta</th>
              <th scope="col" className={cn(th, "text-right")} title={`Referencias con inventario para ${filters.overstock_days} días o más`}>
                Sobreinventario
              </th>
              <th scope="col" className={cn(th, "text-right")}>Sin venta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {summary.rows.map((row) => (
              <Row key={row.co ?? "none"} row={row} filters={filters} bySegment={bySegment} onOpen={onOpen} />
            ))}
          </tbody>
          <tfoot className="border-t-2 border-border-control bg-canvas-subtle font-semibold">
            <Row row={summary.total} filters={filters} bySegment={bySegment} onOpen={onOpen} />
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function Row({
  row,
  filters,
  bySegment,
  onOpen,
}: {
  row: CenterRow;
  filters: InventoryFilters;
  bySegment: boolean;
  onOpen: (co: string, status: ItemStatus | "") => void;
}) {
  const co = row.co ?? "";
  const name = row.co ? `${row.co} · ${row.name ?? ""}`.trim() : "Nacional";
  const days = filters.basis === "habiles" ? row.working_days : row.days;
  return (
    <tr>
      <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium [&_button]:text-left">
        <Open label={`Ver las referencias de ${name}`} onClick={() => onOpen(co, "")}>
          {name}
        </Open>
      </th>
      {bySegment && SEGMENT_ORDER.map((segment) => <td key={segment} className={cn(td, "text-text-secondary")}>{formatMillions(row.stock_by_segment[segment] ?? "0")}</td>)}
      <td className={td}>{formatMillions(row.stock)}</td>
      <td className={td}>{formatMillions(row.cost)}</td>
      <td className={td}>{formatDays(days)}</td>
      <td className={td}>
        <Open label={`Ver las referencias agotadas con venta de ${name}`} onClick={() => onOpen(co, "agotada")}>
          {formatCount(row.out_of_stock)}
        </Open>
      </td>
      <td className={td}>
        <Open label={`Ver las referencias con sobreinventario de ${name}`} onClick={() => onOpen(co, "sobreinventario")}>
          {formatCount(row.overstock)}
        </Open>
        <span className="block text-xs font-normal text-text-secondary">{formatMillions(row.overstock_value)}</span>
      </td>
      <td className={td}>
        <Open label={`Ver las referencias sin venta de ${name}`} onClick={() => onOpen(co, "sin_venta")}>
          {formatCount(row.no_sales)}
        </Open>
        <span className="block text-xs font-normal text-text-secondary">{formatMillions(row.no_sales_value)}</span>
      </td>
    </tr>
  );
}

/** A figure that opens the references behind it. */
function Open({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-sm underline decoration-border-control underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
    >
      {children}
    </button>
  );
}
