"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";

import Pager from "@/shared/components/pager";
import SortHeader, { td, type SortOrder } from "@/shared/components/sort-header";
import { Button } from "@/shared/components/ui/button";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { usePendingLines } from "../hooks/use-purchases";
import { BUCKET_LABEL, OLD_BUCKETS, formatCop, formatCount, formatDay, formatUnits } from "../lib/format";
import type { AgeBucket, PendingSort, PurchaseFilters } from "../types/purchases.types";

const PAGE_SIZE = 50;
const TABS: (AgeBucket | "")[] = ["", "0-15", "16-30", "31-60", "61+"];

/** The pending lines behind a card or a row, one tab per age, oldest first by default. */
export default function PendingLines({
  filters,
  q,
  bucket: initialBucket,
  title,
  onClose,
}: {
  filters: PurchaseFilters;
  q: string;
  bucket: AgeBucket | "";
  title: string;
  onClose: () => void;
}) {
  const [bucket, setBucket] = useState<AgeBucket | "">(initialBucket);
  const [sort, setSort] = useState<PendingSort>("days");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const query = usePendingLines({ ...filters, q, bucket, sort, order, page, size: PAGE_SIZE });
  const result = query.data;
  const rows = result?.items ?? [];
  const panelId = useId();

  const changeSort = (field: PendingSort, direction: SortOrder) => {
    setSort(field);
    setOrder(direction);
    setPage(1);
  };
  const sortProps = { sort, order, onSort: changeSort, onReset: () => changeSort("days", "desc") };

  return (
    <section aria-label={`Líneas pendientes · ${title}`} className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Líneas pendientes · {title}</h2>
          <p className="text-xs text-text-secondary">Con los filtros de arriba. Valores antes de IVA.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X aria-hidden="true" /> Cerrar
        </Button>
      </header>

      <div role="tablist" aria-label="Antigüedad de la orden" className="flex flex-wrap border-b border-border">
        {TABS.map((tab) => (
          <ViewTab
            key={tab || "all"}
            selected={tab === bucket}
            onSelect={() => {
              setBucket(tab);
              setPage(1);
            }}
            controls={panelId}
          >
            <span className="whitespace-nowrap">{tab ? BUCKET_LABEL[tab] : "Todas"}</span>
          </ViewTab>
        ))}
      </div>

      <div id={panelId} role="tabpanel">
        {query.isPending ? (
          <div className="h-60 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las líneas" />
        ) : query.isError && !result ? (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(query.error)}{" "}
            <button type="button" className="underline" onClick={() => query.refetch()}>
              Reintentar
            </button>
          </p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-secondary">Ninguna línea pendiente con esta antigüedad y estos filtros.</p>
        ) : (
          <div className={cn("space-y-2", query.isPlaceholderData && "opacity-60")}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[82rem] table-fixed text-left text-sm">
                <caption className="sr-only">Líneas pendientes de {title}</caption>
                <colgroup>
                  <col style={{ width: "8rem" }} />
                  <col style={{ width: "4.5rem" }} />
                  <col style={{ width: "14rem" }} />
                  <col style={{ width: "18rem" }} />
                  <col style={{ width: "7.5rem" }} />
                  <col style={{ width: "4.5rem" }} />
                  <col style={{ width: "6.5rem" }} />
                  <col style={{ width: "6.5rem" }} />
                  <col style={{ width: "6.5rem" }} />
                  <col style={{ width: "9rem" }} />
                </colgroup>
                <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <SortHeader label="Orden" fields={[["document", "Orden"]]} {...sortProps} />
                    <SortHeader label="C.O." fields={[["co", "C.O."]]} {...sortProps} />
                    <SortHeader label="Proveedor" fields={[["supplier", "Proveedor"]]} {...sortProps} />
                    <SortHeader label="Referencia" fields={[["sku", "Referencia"]]} {...sortProps} />
                    <SortHeader label="Fecha orden" fields={[["order_date", "Fecha orden"]]} {...sortProps} />
                    <SortHeader label="Días" fields={[["days", "Días"]]} className="text-right" {...sortProps} />
                    <SortHeader label="Ordenada" className="text-right" {...sortProps} />
                    <SortHeader label="Recibida" className="text-right" {...sortProps} />
                    <SortHeader label="Pendiente" className="text-right" {...sortProps} />
                    <SortHeader label="Valor pendiente" fields={[["value", "Valor pendiente"]]} className="text-right" {...sortProps} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((line, index) => (
                    <tr key={`${line.document}-${line.co}-${line.sku ?? ""}-${index}`} className="hover:bg-primary-subtle">
                      <td className={td}>
                        <span className="font-mono text-xs">{line.document}</span>
                        {line.status && <span className="block text-xs text-text-secondary">{line.status}</span>}
                      </td>
                      <td className={cn(td, "tabular-nums")}>
                        {line.co}
                        {line.warehouse && <span className="block text-xs text-text-secondary">{line.warehouse}</span>}
                      </td>
                      <td className={td}>
                        <span className="block truncate" title={line.supplier ?? undefined}>
                          {line.supplier_code ? `${line.supplier_code} · ` : ""}
                          {line.supplier ?? "—"}
                        </span>
                        {line.nit && (
                          <span className="block truncate text-xs text-text-secondary" title={line.nit_name ?? undefined}>
                            NIT {line.nit}
                            {line.nit_name ? ` · ${line.nit_name}` : ""}
                          </span>
                        )}
                      </td>
                      <td className={td}>
                        <span className="font-mono text-xs">{line.sku ?? "—"}</span>
                        <span className="line-clamp-2 text-xs" title={line.description ?? undefined}>
                          {line.description}
                        </span>
                      </td>
                      <td className={cn(td, "tabular-nums")}>{formatDay(line.order_date)}</td>
                      <td className={cn(td, "text-right tabular-nums", OLD_BUCKETS.includes(line.bucket) && "text-danger")}>{formatCount(line.days)}</td>
                      <td className={cn(td, "text-right tabular-nums")}>{formatUnits(line.qty_ordered)}</td>
                      <td className={cn(td, "text-right tabular-nums")}>{formatUnits(line.qty_received)}</td>
                      <td className={cn(td, "text-right tabular-nums")}>{formatUnits(line.qty_pending)}</td>
                      <td className={cn(td, "text-right tabular-nums")} title={`Con IVA: ${formatCop(line.value_with_tax)}`}>
                        {formatCop(line.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs tabular-nums text-text-secondary">
                  {formatCount(result.total)} {result.total === 1 ? "línea" : "líneas"}
                </span>
                <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={setPage} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
