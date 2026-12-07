"use client";

import { useState } from "react";

import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { cn } from "@/shared/lib/utils";

import { BREAKDOWNS, SEGMENT_ORDER, formatCount, formatDays, formatMillions } from "../lib/format";
import type { Breakdown, GroupRow, InventoryFilters, InventorySummary, ItemStatus, Segment } from "../types/inventory.types";

// One line per header, centered on the row: two-line headers left the columns at different heights.
const th = "h-10 whitespace-nowrap px-3 py-2 align-middle";
const td = "px-3 py-2 text-right tabular-nums";

/**
 * The area's table: stock, the cost of the window's sales, the days it lasts
 * and the references out of stock, overstocked and without sales, one row per
 * C.O., warehouse or product value and the total last. A row's name or any of
 * its counts opens its references.
 */
export default function SummaryTable({
  summary,
  filters,
  segmentLabels,
  totalName,
  breakdowns,
  onOpen,
}: {
  summary: InventorySummary;
  filters: InventoryFilters;
  segmentLabels: Record<Segment, string>;
  /** «Nacional», or the C.O. chosen. */
  totalName: string;
  /** The «Ver por» chips, above the table. */
  breakdowns: React.ReactNode;
  onOpen: (row: GroupRow, total: boolean, status: ItemStatus | "", title: string) => void;
}) {
  const [bySegment, setBySegment] = useState(false);
  const by = summary.by;
  const look = BREAKDOWNS.find((item) => item.key === by) ?? BREAKDOWNS[0];
  const daysLabel = filters.basis === "habiles" ? "hábiles" : "calendario";
  const shared = { by, filters, bySegment, segmentLabels, onOpen };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {breakdowns}
        <ToggleChip active={bySegment} onClick={() => setBySegment(!bySegment)} title="Muestra el inventario de cada segmento de bodega, elegido o no">
          Inventario por segmento
        </ToggleChip>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className={cn("w-full text-left text-sm", bySegment ? "min-w-[80rem]" : "min-w-[60rem]")}>
          <caption className="sr-only">Inventario, venta a costo y días de inventario por {look.label.toLowerCase()}, con el total al final</caption>
          <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" className={th}>{look.column}</th>
              {bySegment &&
                SEGMENT_ORDER.map((segment) => (
                  <th key={segment} scope="col" className={cn(th, "text-right")}>
                    {segmentLabels[segment]}
                  </th>
                ))}
              <th scope="col" className={cn(th, "text-right")} title="Inventario vendible: el inventario a costo de las bodegas elegidas">
                Inventario
              </th>
              <th scope="col" className={cn(th, "text-right")} title={`Venta a costo de los últimos ${formatCount(summary.window.calendar_days)} días`}>
                Venta a costo
              </th>
              {/* The basis (calendar or working days) is the filter's: the header only says it in its tooltip. */}
              <th scope="col" className={cn(th, "text-right")} title={`Días de inventario: inventario ÷ venta a costo diaria, en días ${daysLabel}`}>
                Días de inventario
              </th>
              <th scope="col" className={cn(th, "text-right")} title="Referencias agotadas con venta en la ventana">
                Agotadas
              </th>
              <th scope="col" className={cn(th, "text-right")} title={`Referencias con inventario para ${filters.overstock_days} días o más`}>
                Sobreinventario
              </th>
              <th scope="col" className={cn(th, "text-right")}>Sin venta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {summary.rows.length === 0 ? (
              <tr>
                <td colSpan={bySegment ? 11 : 7} className="px-3 py-6 text-center text-text-secondary">
                  Nada con inventario o venta con estos filtros.
                </td>
              </tr>
            ) : (
              summary.rows.map((row, index) => <Row key={`${row.key ?? "none"}-${index}`} row={row} total={false} name={rowName(row, by)} {...shared} />)
            )}
          </tbody>
          <tfoot className="border-t-2 border-border-control bg-canvas-subtle font-semibold">
            <Row row={summary.total} total name={totalName} {...shared} />
          </tfoot>
        </table>
      </div>
      {by === "bodega" && (
        <p className="text-xs text-text-secondary">
          Por bodega, una referencia está agotada en la bodega que la vendió: las agotadas pueden sumar más que por C.O.
        </p>
      )}
    </div>
  );
}

/** «001 · ANTIOQUIA», «MDE1 · PRINCIPAL», or the product value; the API names the rows without one («Sin categoría»). */
function rowName(row: GroupRow, by: Breakdown): string {
  if ((by === "co" || by === "bodega" || by === "proveedor") && row.key) return row.name && row.name !== row.key ? `${row.key} · ${row.name}` : row.key;
  return row.name ?? row.key ?? "Sin dato";
}

function Row({
  row,
  total,
  name,
  by,
  filters,
  bySegment,
  segmentLabels,
  onOpen,
}: {
  row: GroupRow;
  total: boolean;
  name: string;
  by: Breakdown;
  filters: InventoryFilters;
  bySegment: boolean;
  segmentLabels: Record<Segment, string>;
  onOpen: (row: GroupRow, total: boolean, status: ItemStatus | "", title: string) => void;
}) {
  // A row without a value («Sin categoría») has no filter to open it with.
  const openable = total || row.key !== null;
  const days = filters.basis === "habiles" ? row.working_days : row.days;
  const where = by === "bodega" && !total ? [row.co ? `C.O. ${row.co}` : null, row.segment ? segmentLabels[row.segment] : null].filter(Boolean).join(" · ") : null;
  const figure = (status: ItemStatus, words: string, value: number) =>
    openable ? (
      <Open label={`Ver las referencias ${words} de ${name}`} onClick={() => onOpen(row, total, status, name)}>
        {formatCount(value)}
      </Open>
    ) : (
      formatCount(value)
    );

  return (
    // The whole row says it opens: it lights up under the pointer, and a click anywhere opens all its
    // references. The name and the counts stay buttons, for the keyboard and for one status.
    <tr
      className={cn(openable && "cursor-pointer transition-colors hover:bg-primary-subtle motion-reduce:transition-none")}
      onClick={openable ? () => onOpen(row, total, "", name) : undefined}
      title={openable ? `Ver las referencias de ${name}` : undefined}
    >
      <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium">
        {openable ? (
          <Open label={`Ver las referencias de ${name}`} onClick={() => onOpen(row, total, "", name)} className="text-left">
            {name}
          </Open>
        ) : (
          <span className="text-text-secondary">{name}</span>
        )}
        {where && <span className="block text-xs font-normal text-text-secondary">{where}</span>}
      </th>
      {bySegment && SEGMENT_ORDER.map((segment) => <td key={segment} className={cn(td, "text-text-secondary")}>{formatMillions(row.stock_by_segment[segment] ?? "0")}</td>)}
      <td className={td}>{formatMillions(row.stock)}</td>
      <td className={td}>{formatMillions(row.cost)}</td>
      <td className={td}>{formatDays(days)}</td>
      <td className={td}>{figure("agotada", "agotadas con venta", row.out_of_stock)}</td>
      <td className={td}>
        {figure("sobreinventario", "con sobreinventario", row.overstock)}
        <span className="block text-xs font-normal text-text-secondary">{formatMillions(row.overstock_value)}</span>
      </td>
      <td className={td}>
        {figure("sin_venta", "sin venta", row.no_sales)}
        <span className="block text-xs font-normal text-text-secondary">{formatMillions(row.no_sales_value)}</span>
      </td>
    </tr>
  );
}

/** A name or a figure that opens the references behind it. */
function Open({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        // The row opens all its references; a count opens only its own.
        event.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className={cn(
        "rounded-sm underline decoration-border-control underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11",
        className
      )}
    >
      {children}
    </button>
  );
}
