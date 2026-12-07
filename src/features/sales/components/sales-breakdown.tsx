"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import SortHeader, { type SortOrder } from "@/shared/components/sort-header";
import { Button } from "@/shared/components/ui/button";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useDownloadSalesBreakdown, useSalesBreakdown } from "../hooks/use-sales";
import { SALES_BREAKDOWNS, formatCop, formatCount, formatMillions, formatShare, formatUnits } from "../lib/format";
import type { SalesBy, SalesFilters, SalesGroup, SalesSort, SalesTotals } from "../types/sales.types";

const PAGE_SIZE = 50;
const SEGMENT_LABEL: Record<string, string> = { bp: "BP", bsp: "BSP", promocional: "Promocionales", otras: "Otras" };
const td = "whitespace-nowrap px-3 py-2 text-right tabular-nums";

/** Names for values a row set that no field lists: a reference's description, a supplier's name. */
export type FilterNames = Partial<Record<"supplier" | "reference", string>>;

/** «001 · ANTIOQUIA», «MDE1 · PRINCIPAL», «8 · TEAM FOODS», or the value; the API names the rows without one. */
function rowName(row: SalesGroup, by: SalesBy): string {
  if ((by === "co" || by === "bodega" || by === "proveedor" || by === "referencia") && row.key && row.name && row.name !== row.key) return `${row.key} · ${row.name}`;
  return row.name ?? row.key ?? "Sin dato";
}

/**
 * The sale by one breakdown at a time. A row's name adds its filter to the
 * whole screen, so the cards and the series show only that row; a warehouse
 * counts alone. By reference the figures go in pesos: one reference is often
 * under a million.
 */
export default function SalesBreakdownTable({
  filters,
  onDrill,
}: {
  filters: SalesFilters;
  onDrill: (patch: Partial<SalesFilters>, names: FilterNames) => void;
}) {
  const [by, setBy] = useState<SalesBy>("co");
  const [sort, setSort] = useState<SalesSort>("sales");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const query = useSalesBreakdown(filters, { by, sort, order, page, size: PAGE_SIZE });
  const result = query.data;
  const rows = result?.rows ?? [];
  const download = useDownloadSalesBreakdown();
  const look = SALES_BREAKDOWNS.find((item) => item.key === by) ?? SALES_BREAKDOWNS[0];
  const money = by === "referencia" ? formatCop : formatMillions;

  const choose = (next: SalesBy) => {
    setBy(next);
    setSort("sales");
    setOrder("desc");
    setPage(1);
  };
  const changeSort = (field: SalesSort, direction: SortOrder) => {
    setSort(field);
    setOrder(direction);
    setPage(1);
  };
  const sortProps = { sort, order, onSort: changeSort, onReset: () => changeSort("sales", "desc") };

  const drill = (row: SalesGroup) => {
    if (row.key === null) return;
    const name = rowName(row, by);
    if (look.filter === "warehouses") return onDrill({ segments: [], warehouses: [row.key] }, {});
    onDrill({ [look.filter]: row.key }, look.filter === "supplier" || look.filter === "reference" ? { [look.filter]: name } : {});
  };
  // A row already narrowed to stays plain: clicking it again changes nothing.
  const applied = (row: SalesGroup) =>
    look.filter === "warehouses" ? filters.segments.length === 0 && filters.warehouses.length === 1 && filters.warehouses[0] === row.key : filters[look.filter] === row.key;

  return (
    <section aria-label="Ventas por grupo" className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div role="group" aria-label="Ver por" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-text-secondary">Ver por</span>
            {SALES_BREAKDOWNS.map((item) => (
              <ToggleChip key={item.key} active={by === item.key} onClick={() => choose(item.key)}>
                {item.label}
              </ToggleChip>
            ))}
          </div>
          <p className="text-xs text-text-secondary">Un clic en el nombre filtra toda la pantalla: las tarjetas y la serie muestran solo esa fila.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={download.isPending}
          onClick={() => download.mutate({ filters, params: { by, sort, order } }, { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) })}
        >
          {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} Descargar Excel (CSV)
        </Button>
      </header>

      {query.isPending ? (
        <div className="h-60 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el desglose" />
      ) : query.isError && !result ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(query.error)}{" "}
          <button type="button" className="underline" onClick={() => query.refetch()}>
            Reintentar
          </button>
        </p>
      ) : (
        <div className={cn("space-y-2", query.isPlaceholderData && "opacity-60")}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <caption className="sr-only">Venta, venta a costo y margen por {look.label.toLowerCase()}</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <SortHeader label={look.label} fields={[["key", "Código"]]} {...sortProps} />
                  <SortHeader label="Venta" fields={[["sales", "Venta"]]} className="text-right" {...sortProps} />
                  <SortHeader label="Venta a costo" fields={[["cost", "Venta a costo"]]} className="text-right" {...sortProps} />
                  <SortHeader label="Margen" fields={[["margin", "Margen"]]} className="text-right" {...sortProps} />
                  <SortHeader label="% margen" fields={[["margin_pct", "% margen"]]} className="text-right" {...sortProps} />
                  <SortHeader label="Participación" title="Parte de la venta de los filtros" className="text-right" {...sortProps} />
                  {by === "referencia" && <SortHeader label="Unidades" fields={[["qty", "Unidades"]]} className="text-right" {...sortProps} />}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={by === "referencia" ? 7 : 6} className="px-3 py-6 text-center text-text-secondary">
                      Sin ventas con estos filtros.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => {
                    const name = rowName(row, by);
                    const where = by === "bodega" ? [row.co ? `C.O. ${row.co}` : null, row.segment ? (SEGMENT_LABEL[row.segment] ?? row.segment) : null].filter(Boolean).join(" · ") : null;
                    return (
                      <tr key={`${row.key ?? "none"}-${index}`} className="hover:bg-primary-subtle">
                        <th scope="row" className="px-3 py-2 text-left font-normal">
                          {row.key !== null && !applied(row) ? (
                            <button
                              type="button"
                              onClick={() => drill(row)}
                              title={`Filtrar toda la pantalla por ${name}`}
                              className="rounded-sm text-left underline decoration-border-control underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
                            >
                              {name}
                            </button>
                          ) : (
                            <span className={cn(row.key === null && "text-text-secondary")}>{name}</span>
                          )}
                          {where && <span className="block text-xs text-text-secondary">{where}</span>}
                        </th>
                        <td className={td}>{money(row.sales)}</td>
                        <td className={td}>{money(row.cost)}</td>
                        <td className={td}>{money(row.margin)}</td>
                        <td className={td}>{formatShare(row.margin_pct)}</td>
                        <td className={td}>{formatShare(row.share)}</td>
                        {by === "referencia" && <td className={td}>{formatUnits(row.qty)}</td>}
                      </tr>
                    );
                  })
                )}
              </tbody>
              {result && <TotalRow total={result.total} money={money} withQty={by === "referencia"} />}
            </table>
          </div>
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">
                {formatCount(result.count)} {result.count === 1 ? "fila" : "filas"}
              </span>
              <Pager page={result.page} size={result.size} total={result.count} count={rows.length} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function TotalRow({ total, money, withQty }: { total: SalesTotals; money: (value: SalesTotals["sales"]) => string; withQty: boolean }) {
  return (
    <tfoot className="border-t-2 border-border-control bg-canvas-subtle font-semibold">
      <tr>
        <th scope="row" className="px-3 py-2 text-left">
          Total
        </th>
        <td className={td}>{money(total.sales)}</td>
        <td className={td}>{money(total.cost)}</td>
        <td className={td}>{money(total.margin)}</td>
        <td className={td}>{formatShare(total.margin_pct)}</td>
        <td className={td}>{formatShare(1)}</td>
        {withQty && <td className={td}>{formatUnits(total.qty)}</td>}
      </tr>
    </tfoot>
  );
}
