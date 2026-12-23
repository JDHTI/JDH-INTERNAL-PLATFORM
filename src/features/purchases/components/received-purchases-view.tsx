"use client";

import { useState } from "react";
import { CloudOff, Download, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import PeriodFilter from "@/shared/components/period-filter";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { useDownloadReceived, useReceivedSummary } from "../hooks/use-purchases";
import { RECEIVED_BREAKDOWNS, ROW_FILTER, formatAverageDays, formatCount, formatDay, formatMillions, formatMonth, rowName } from "../lib/format";
import type { EntryGroup, PurchaseFilters, ReceivedBy } from "../types/purchases.types";
import PurchaseFilterPanel, { CenterFilter, EMPTY_FILTERS, type FilterNames } from "./purchase-filters";

const th = "px-3 py-2 align-bottom";
const td = "whitespace-nowrap px-3 py-2 text-right tabular-nums";
// The two columns outside the net, set apart from the ones that add up to it.
const apart = "border-l border-border";

/** A row's name: an origin by its Spanish name, a reason as SIESA writes it, a month as «Nov 26». */
function entryName(row: EntryGroup, by: ReceivedBy): string {
  if (by === "mes" && row.key) return formatMonth(row.key);
  if (by === "origen") return row.name ?? row.key ?? "Sin origen";
  if (by === "motivo") return row.key ?? row.name ?? "Sin motivo";
  return rowName(row.key, row.name);
}

/**
 * Compras ingresadas: the warehouse entries (EA) and the imported goods less
 * the returns to suppliers (DE), before VAT, for a year or one month. The
 * import's costs and the surcharges show apart, outside the net. A row's name
 * narrows the view to it and turns the table: a month opens its suppliers,
 * anything else its months.
 */
export default function ReceivedPurchasesView() {
  const [filters, setFilters] = useState<PurchaseFilters>(EMPTY_FILTERS);
  const [names, setNames] = useState<FilterNames>({});
  const [by, setBy] = useState<ReceivedBy>("mes");
  const query = useReceivedSummary(filters, by);
  const summary = query.data;
  const download = useDownloadReceived();

  const change = (patch: Partial<PurchaseFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);
  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setNames({});
  };

  const drill = (row: EntryGroup) => {
    if (row.key === null) return;
    if (by === "mes") {
      // A month's row becomes that month, by supplier.
      const [year, month] = row.key.split("-").map(Number);
      change({ year, month });
      setBy("proveedor");
      return;
    }
    const field = ROW_FILTER[by];
    if (!field || field === "document") return;
    change({ [field]: row.key });
    setNames((current) => ({ ...current, [field]: row.name ?? row.key ?? "" }));
    setBy("mes");
  };
  const drillable = (row: EntryGroup) => row.key !== null && (by === "mes" || ROW_FILTER[by] !== undefined);
  const maxNet = Math.max(0, ...(summary?.rows ?? []).map((row) => toNumber(row.net) ?? 0));
  const look = RECEIVED_BREAKDOWNS.find((item) => item.key === by) ?? RECEIVED_BREAKDOWNS[0];

  return (
    <div className="space-y-4">
      <PurchaseFilterPanel
        label="Filtros de compras ingresadas"
        filters={filters}
        onChange={change}
        names={names}
        onReset={filtered ? reset : null}
        second={
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            <CenterFilter value={filters.co} onChange={(co) => change({ co })} />
            <PeriodFilter
              label="Fecha de la entrada"
              value={{ year: filters.year, month: filters.month }}
              onChange={(period) => change({ year: period.year ?? EMPTY_FILTERS.year, month: period.month })}
            />
          </div>
        }
      />

      {!summary && !query.isError ? (
        <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las compras" />
      ) : !summary ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron leer las compras"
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
          <p className="text-xs text-text-secondary">
            Entradas de almacén de SIESA (EA) y mercancía importada, menos devoluciones a proveedor (DE), antes de IVA · del {formatDay(summary.since)} al{" "}
            {formatDay(summary.until)}
            {summary.data_until && <> · datos hasta el {formatDay(summary.data_until)}</>}
          </p>

          <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            <Card label="Compras netas" value={formatMillions(summary.total.net)}>
              Entradas {formatMillions(summary.total.entries)} · devoluciones {formatMillions(summary.total.returns)}
            </Card>
            <Card label="Importación" value={formatMillions(summary.total.imports)}>
              Mercancía importada, ya incluida en las compras netas
            </Card>
            <Card label="Documentos de entrada" value={formatCount(summary.total.documents)}>
              {formatCount(summary.total.orders)} {summary.total.orders === 1 ? "orden" : "órdenes"} de compra
            </Card>
            <Card label="Referencias compradas" value={formatCount(summary.total.references)}>
              De {formatCount(summary.total.suppliers)} {summary.total.suppliers === 1 ? "proveedor" : "proveedores"}
            </Card>
            <Card label="Lead time real" value={formatAverageDays(summary.total.real_lead_days)}>
              Promedio entre la orden de compra y la entrada
            </Card>
          </dl>

          <section aria-label="Compras por grupo" className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div role="group" aria-label="Ver por" className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-text-secondary">Ver por</span>
                  {RECEIVED_BREAKDOWNS.map((item) => (
                    <ToggleChip key={item.key} active={by === item.key} onClick={() => setBy(item.key)}>
                      {item.label}
                    </ToggleChip>
                  ))}
                </div>
                <p className="text-xs text-text-secondary">
                  {by === "mes" ? "Un clic en el mes muestra sus proveedores." : "Un clic en el nombre filtra la vista y muestra sus meses."}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={download.isPending}
                onClick={() => download.mutate({ filters, by }, { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) })}
              >
                {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} Descargar Excel (CSV)
              </Button>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[76rem] text-left text-sm">
                <caption className="sr-only">
                  Compras netas por {look.label.toLowerCase()}, con los gastos de importación y los sobrecostos aparte: no suman al neto
                </caption>
                <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <th scope="col" className={th}>{look.label}</th>
                    <th scope="col" className={cn(th, "text-right")} title="Entradas de almacén (EA) y mercancía importada">
                      Entradas
                    </th>
                    <th scope="col" className={cn(th, "text-right")} title="Mercancía importada, ya incluida en las entradas y en el neto">
                      Importación
                    </th>
                    <th scope="col" className={cn(th, "text-right")}>Devoluciones</th>
                    <th scope="col" className={cn(th, "text-right")}>Neto</th>
                    <th scope="col" className={cn(th, "text-right")}>Documentos</th>
                    <th scope="col" className={cn(th, apart, "text-right")} title="Fletes, puerto, aduana e impuestos de las importaciones. No suman al neto.">
                      Gastos de importación
                    </th>
                    <th scope="col" className={cn(th, "text-right")} title="Ajustes de valor de compras (SBC). No suman al neto.">
                      Sobrecostos
                    </th>
                    <th scope="col" className={cn(th, "w-[20%]")}>
                      <span className="sr-only">Neto en barra</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-3 py-6 text-center text-text-secondary">
                        Ninguna entrada con estos filtros en este período.
                      </td>
                    </tr>
                  ) : (
                    summary.rows.map((row, index) => {
                      const name = entryName(row, by);
                      const net = toNumber(row.net) ?? 0;
                      return (
                        <tr key={`${row.key ?? "none"}-${index}`}>
                          <th scope="row" className="px-3 py-2 text-left font-normal">
                            {drillable(row) ? (
                              <button
                                type="button"
                                onClick={() => drill(row)}
                                title={by === "mes" ? `Ver los proveedores de ${name}` : `Filtrar por ${name} y ver sus meses`}
                                className="rounded-sm text-left underline decoration-border-control underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
                              >
                                {name}
                              </button>
                            ) : (
                              name
                            )}
                          </th>
                          <td className={td}>{formatMillions(row.entries)}</td>
                          <td className={td}>{formatMillions(row.imports)}</td>
                          <td className={td}>{formatMillions(row.returns)}</td>
                          <td className={cn(td, "font-semibold")}>{formatMillions(row.net)}</td>
                          <td className={td}>{formatCount(row.documents)}</td>
                          <td className={cn(td, apart)}>{formatMillions(row.import_costs)}</td>
                          <td className={td}>{formatMillions(row.surcharges)}</td>
                          <td className="px-3 py-2 align-middle">
                            <span className="block h-2 rounded-r-sm bg-canvas-subtle" aria-hidden="true">
                              <span className="block h-full rounded-r-sm bg-text-secondary" style={{ width: `${maxNet > 0 ? (Math.max(0, net) / maxNet) * 100 : 0}%` }} />
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot className="border-t-2 border-border-control bg-canvas-subtle font-semibold">
                  <tr>
                    <th scope="row" className="px-3 py-2 text-left">
                      Total
                    </th>
                    <td className={td}>{formatMillions(summary.total.entries)}</td>
                    <td className={td}>{formatMillions(summary.total.imports)}</td>
                    <td className={td}>{formatMillions(summary.total.returns)}</td>
                    <td className={td}>{formatMillions(summary.total.net)}</td>
                    <td className={td}>{formatCount(summary.total.documents)}</td>
                    <td className={cn(td, apart)}>{formatMillions(summary.total.import_costs)}</td>
                    <td className={td}>{formatMillions(summary.total.surcharges)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="text-xs text-text-secondary">
              Gastos de importación (fletes, puerto, aduana e impuestos) y sobrecostos (ajustes de valor, SBC): no suman al neto.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

function Card({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface p-3">
      <dt className="text-xs font-medium text-text-secondary">{label}</dt>
      <dd className="mt-1 space-y-0.5">
        <span className="block text-2xl font-semibold tabular-nums">{value}</span>
        <span className="block text-xs text-text-secondary">{children}</span>
      </dd>
    </div>
  );
}
