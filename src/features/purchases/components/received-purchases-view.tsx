"use client";

import { useState } from "react";
import { CloudOff, Download, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { useDownloadReceived, useReceivedSummary } from "../hooks/use-purchases";
import { RECEIVED_BREAKDOWNS, ROW_FILTER, formatAverageDays, formatCount, formatDay, formatMillions, formatMonth, rowName } from "../lib/format";
import type { EntryGroup, MonthRange, PurchaseFilters, ReceivedBy } from "../types/purchases.types";
import PurchaseFilterPanel, { CenterFilter, EMPTY_FILTERS, type FilterNames } from "./purchase-filters";

const th = "px-3 py-2 align-bottom";
const td = "whitespace-nowrap px-3 py-2 text-right tabular-nums";
const EMPTY_RANGE: MonthRange = { since: "", until: "" };

/**
 * Compras ingresadas: the warehouse entries (EA) less the returns to
 * suppliers (DE), before VAT, for a range of months. A row's name narrows the
 * view to it and turns the table: a month opens its suppliers, anything else
 * its months.
 */
export default function ReceivedPurchasesView() {
  const [filters, setFilters] = useState<PurchaseFilters>(EMPTY_FILTERS);
  const [names, setNames] = useState<FilterNames>({});
  const [range, setRange] = useState<MonthRange>(EMPTY_RANGE);
  const [by, setBy] = useState<ReceivedBy>("mes");
  const query = useReceivedSummary(filters, range, by);
  const summary = query.data;
  const download = useDownloadReceived();

  const change = (patch: Partial<PurchaseFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS) || range.since !== "" || range.until !== "";
  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setNames({});
    setRange(EMPTY_RANGE);
  };

  // The months shown: the ones picked, or the API's default it answered with.
  const shownSince = range.since || summary?.since.slice(0, 7) || "";
  const shownUntil = range.until || summary?.until.slice(0, 7) || "";
  const setMonth = (field: keyof MonthRange, value: string) => {
    if (!value) return;
    const next = { since: shownSince, until: shownUntil, [field]: value };
    // A range the wrong way round becomes a single month.
    if (next.since && next.until && next.since > next.until) {
      if (field === "since") next.until = value;
      else next.since = value;
    }
    setRange(next);
  };

  const drill = (row: EntryGroup) => {
    if (row.key === null) return;
    if (by === "mes") {
      setRange({ since: row.key, until: row.key });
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
          <div className="grid gap-3 md:grid-cols-3 2xl:grid-cols-5">
            <CenterFilter value={filters.co} onChange={(co) => change({ co })} />
            <label className="space-y-1">
              <span className="block text-xs font-medium text-text-secondary">Desde</span>
              <Input type="month" value={shownSince} max={shownUntil || undefined} onChange={(event) => setMonth("since", event.target.value)} />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-medium text-text-secondary">Hasta</span>
              <Input type="month" value={shownUntil} min={shownSince || undefined} onChange={(event) => setMonth("until", event.target.value)} />
            </label>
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
            Entradas de almacén de SIESA (EA) menos devoluciones a proveedor (DE), antes de IVA
            {summary.data_until && <> · datos hasta el {formatDay(summary.data_until)}</>}
          </p>

          <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Compras netas" value={formatMillions(summary.total.net)}>
              Entradas {formatMillions(summary.total.entries)} · devoluciones {formatMillions(summary.total.returns)}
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
                onClick={() => download.mutate({ filters, range, by }, { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) })}
              >
                {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} Descargar Excel (CSV)
              </Button>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <caption className="sr-only">Compras netas por {look.label.toLowerCase()}</caption>
                <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <th scope="col" className={th}>{look.label}</th>
                    <th scope="col" className={cn(th, "text-right")}>Entradas</th>
                    <th scope="col" className={cn(th, "text-right")}>Devoluciones</th>
                    <th scope="col" className={cn(th, "text-right")}>Neto</th>
                    <th scope="col" className={cn(th, "text-right")}>Documentos</th>
                    <th scope="col" className={cn(th, "w-[28%]")}>
                      <span className="sr-only">Neto en barra</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-text-secondary">
                        Ninguna entrada con estos filtros y estos meses.
                      </td>
                    </tr>
                  ) : (
                    summary.rows.map((row, index) => {
                      const name = by === "mes" && row.key ? formatMonth(row.key) : rowName(row.key, row.name);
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
                          <td className={td}>{formatMillions(row.returns)}</td>
                          <td className={cn(td, "font-semibold")}>{formatMillions(row.net)}</td>
                          <td className={td}>{formatCount(row.documents)}</td>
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
                    <td className={td}>{formatMillions(summary.total.returns)}</td>
                    <td className={td}>{formatMillions(summary.total.net)}</td>
                    <td className={td}>{formatCount(summary.total.documents)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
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
