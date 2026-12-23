"use client";

import { useEffect, useRef, useState } from "react";
import { CloudOff, Download, Loader2, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import PeriodFilter from "@/shared/components/period-filter";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { periodName } from "@/shared/lib/period";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { useDownloadPending, usePendingSummary } from "../hooks/use-purchases";
import { BUCKET_LABEL, OLD_BUCKETS, PENDING_BREAKDOWNS, ROW_FILTER, formatCount, formatDay, formatLeadDays, formatMillions, formatShare, formatWhen, rowName } from "../lib/format";
import type { AgeBucket, PendingBy, PendingGroup, PurchaseFilters } from "../types/purchases.types";
import PendingLines from "./pending-lines";
import PurchaseFilterPanel, { CenterFilter, EMPTY_FILTERS, SecondField, type FilterNames } from "./purchase-filters";

const th = "px-3 py-2 align-bottom";
const td = "whitespace-nowrap px-3 py-2 text-right tabular-nums";

interface Detail {
  filters: PurchaseFilters;
  q: string;
  bucket: AgeBucket | "";
  title: string;
}

/**
 * ODC pendientes: what the suppliers still owe on the open purchase orders,
 * before VAT, by age and by supplier or any other breakdown. A card or a row
 * opens its lines below.
 */
export default function PendingOrdersView() {
  const [filters, setFilters] = useState<PurchaseFilters>(EMPTY_FILTERS);
  const [names, setNames] = useState<FilterNames>({});
  const [search, setSearch] = useState("");
  const [by, setBy] = useState<PendingBy>("proveedor");
  const [detail, setDetail] = useState<Detail | null>(null);
  const q = useDebouncedValue(search.trim());
  const query = usePendingSummary(filters, q, by);
  const summary = query.data;
  const download = useDownloadPending();
  const detailRef = useRef<HTMLDivElement>(null);

  const change = (patch: Partial<PurchaseFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const filtered = search !== "" || JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);
  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setNames({});
    setSearch("");
  };

  useEffect(() => {
    if (detail) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [detail]);

  /** A row's lines: the view's filters plus the row's own (an order exactly, a warehouse by code). */
  const openRow = (row: PendingGroup, total: boolean) => {
    const title = total ? "Todas las líneas" : rowName(row.key, row.name);
    if (total) return setDetail({ filters, q, bucket: "", title });
    const field = ROW_FILTER[by];
    if (row.key !== null && field) setDetail({ filters: { ...filters, [field]: row.key }, q, bucket: "", title });
  };
  const openable = (row: PendingGroup, total: boolean) => total || (row.key !== null && ROW_FILTER[by] !== undefined);

  return (
    <div className="space-y-4">
      <PurchaseFilterPanel
        label="Filtros de órdenes de compra pendientes"
        filters={filters}
        onChange={change}
        names={names}
        onReset={filtered ? reset : null}
        second={
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            <CenterFilter value={filters.co} onChange={(co) => change({ co })} />
            {/* «Todos los años» sends no period: the pending lines of old orders too. */}
            <PeriodFilter label="Fecha de la orden" allYears value={{ year: filters.year, month: filters.month }} onChange={(period) => change(period)} />
            <SecondField label="Buscar" className="sm:w-auto sm:min-w-72 sm:flex-1">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Proveedor, NIT, orden o referencia"
                  aria-label="Buscar por proveedor, NIT, razón social, orden, referencia o descripción"
                  className="pl-9"
                />
              </div>
            </SecondField>
          </div>
        }
      />

      {!summary && !query.isError ? (
        <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las órdenes pendientes" />
      ) : !summary ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron leer las órdenes pendientes"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)} La consulta se hace en vivo contra el DWH; si estaba ocupado, reintenta en un momento.
        </StatePanel>
      ) : (
        <div className={cn("space-y-4", query.isFetching && "opacity-60")}>
          <p className="text-xs text-text-secondary">
            Foto del {formatWhen(summary.read_at)} · órdenes de {periodName(filters)} · valores antes de IVA
          </p>

          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {summary.buckets.map((bucket) => {
              const old = OLD_BUCKETS.includes(bucket.label);
              return (
                <button
                  key={bucket.label}
                  type="button"
                  onClick={() => setDetail({ filters, q, bucket: bucket.label, title: `Órdenes de ${BUCKET_LABEL[bucket.label].toLowerCase()}` })}
                  className="min-w-0 rounded-lg border border-border bg-surface p-3 text-left hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  title={`Ver las líneas de ${BUCKET_LABEL[bucket.label].toLowerCase()}`}
                >
                  <span className="block text-xs font-medium text-text-secondary">Órdenes de {BUCKET_LABEL[bucket.label].toLowerCase()}</span>
                  <span className="mt-1 block text-2xl font-semibold tabular-nums">{formatMillions(bucket.value)}</span>
                  <span className={cn("block text-xs tabular-nums", old && bucket.lines > 0 ? "text-danger" : "text-text-secondary")}>
                    {formatCount(bucket.lines)} {bucket.lines === 1 ? "línea" : "líneas"} · {formatShare(bucket.share)} del total
                  </span>
                </button>
              );
            })}
          </div>

          <section aria-label="Pendiente por grupo" className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div role="group" aria-label="Ver por" className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-text-secondary">Ver por</span>
                  {PENDING_BREAKDOWNS.map((item) => (
                    <ToggleChip key={item.key} active={by === item.key} onClick={() => setBy(item.key)}>
                      {item.label}
                    </ToggleChip>
                  ))}
                </div>
                <p className="text-xs text-text-secondary">
                  Lead time pactado: los días de entrega del NIT en su C.O., ponderados por el valor pendiente. Lead time real: días promedio entre la
                  orden y la entrada de almacén en los últimos 90 días.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={download.isPending}
                onClick={() => download.mutate({ filters, q }, { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) })}
              >
                {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} Descargar Excel (CSV)
              </Button>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[60rem] text-left text-sm">
                <caption className="sr-only">Valor pendiente de las órdenes de compra por {PENDING_BREAKDOWNS.find((item) => item.key === by)?.label.toLowerCase()}</caption>
                <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <th scope="col" className={th}>{PENDING_BREAKDOWNS.find((item) => item.key === by)?.label}</th>
                    <th scope="col" className={cn(th, "text-right")}>Pendiente</th>
                    <th scope="col" className={cn(th, "text-right")}>Órdenes</th>
                    <th scope="col" className={cn(th, "text-right")}>Líneas</th>
                    <th scope="col" className={cn(th, "text-right")} title="Valor pendiente de las líneas con más de 30 días">
                      Más de 30 días
                    </th>
                    <th scope="col" className={th}>Orden más antigua</th>
                    <th scope="col" className={cn(th, "text-right")}>Lead time pactado</th>
                    <th scope="col" className={cn(th, "text-right")}>Lead time real</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-6 text-center text-text-secondary">
                        Ninguna orden pendiente con estos filtros.
                      </td>
                    </tr>
                  ) : (
                    summary.rows.map((row, index) => <Row key={`${row.key ?? "none"}-${index}`} row={row} total={false} openable={openable(row, false)} onOpen={openRow} />)
                  )}
                </tbody>
                <tfoot className="border-t-2 border-border-control bg-canvas-subtle font-semibold">
                  <Row row={summary.total} total openable onOpen={openRow} />
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      )}

      {detail && (
        <div ref={detailRef} className="scroll-mt-4">
          <PendingLines key={`${detail.title}-${detail.bucket}`} {...detail} onClose={() => setDetail(null)} />
        </div>
      )}
    </div>
  );
}

function Row({ row, total, openable, onOpen }: { row: PendingGroup; total: boolean; openable: boolean; onOpen: (row: PendingGroup, total: boolean) => void }) {
  const name = total ? "Total" : rowName(row.key, row.name);
  const old = (toNumber(row.old_value) ?? 0) > 0;
  return (
    <tr>
      <th scope="row" className="px-3 py-2 text-left font-medium">
        {openable ? (
          <button
            type="button"
            onClick={() => onOpen(row, total)}
            title={`Ver las líneas de ${name}`}
            className="rounded-sm text-left underline decoration-border-control underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
          >
            {name}
          </button>
        ) : (
          name
        )}
      </th>
      <td className={td}>{formatMillions(row.value)}</td>
      <td className={td}>{formatCount(row.orders)}</td>
      <td className={td}>{formatCount(row.lines)}</td>
      <td className={cn(td, old && "text-danger")}>{formatMillions(row.old_value)}</td>
      <td className="px-3 py-2 tabular-nums">
        {formatDay(row.oldest_order_date)}
        {row.oldest_days !== null && <span className="block text-xs font-normal text-text-secondary">hace {formatCount(row.oldest_days)} días</span>}
      </td>
      <td className={td}>{formatLeadDays(row.agreed_lead_days)}</td>
      <td className={td}>{formatLeadDays(row.real_lead_days)}</td>
    </tr>
  );
}
