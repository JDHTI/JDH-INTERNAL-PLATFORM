"use client";

import { useId, useState } from "react";
import { Search, X } from "lucide-react";

import Pager from "@/shared/components/pager";
import SortHeader, { td, type SortOrder } from "@/shared/components/sort-header";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useInventoryItems } from "../hooks/use-inventory";
import { STATUS_LOOK, formatCop, formatCount, formatDay, formatDays, formatUnits } from "../lib/format";
import type { InventoryFilters, InventoryItem, ItemGrain, ItemSort, ItemStatus } from "../types/inventory.types";

const PAGE_SIZE = 50;
const TABS: { status: ItemStatus | ""; label: string }[] = [
  { status: "", label: "Todas" },
  { status: "agotada", label: "Agotadas con venta" },
  { status: "sobreinventario", label: "Sobreinventario" },
  { status: "sin_venta", label: "Sin venta" },
  { status: "normal", label: "Normales" },
];

/** What a tab opens sorted by: the agotadas by what they sold, the rest by the stock they hold. */
const defaultSort = (status: ItemStatus | ""): ItemSort => (status === "agotada" ? "cost" : "value");

/**
 * The references behind a row of the table, with its filters, one tab per
 * status. By warehouse (`grain=bodega`) each row is a reference in one warehouse.
 */
export default function InventoryItems({
  filters,
  grain,
  title,
  initialStatus,
  onClose,
}: {
  filters: InventoryFilters;
  grain: ItemGrain;
  /** The row it was opened from: «001 · ANTIOQUIA», «MDE1 · PRINCIPAL», a category… */
  title: string;
  initialStatus: ItemStatus | "";
  onClose: () => void;
}) {
  const [status, setStatus] = useState<ItemStatus | "">(initialStatus);
  const [text, setText] = useState("");
  const [sort, setSort] = useState<ItemSort>(defaultSort(initialStatus));
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(text.trim());
  const query = useInventoryItems({ ...filters, grain, status, q, sort, order, page, size: PAGE_SIZE });
  const result = query.data;
  const rows = result?.items ?? [];
  const panelId = useId();
  // The C.O. column, when the rows may come from more than one; the warehouse, by warehouse.
  const national = filters.co === "";
  const byWarehouse = grain === "bodega";
  // Where each row is, when the rows may come from more than one place.
  const where = national || byWarehouse;

  const choose = (next: ItemStatus | "") => {
    setStatus(next);
    setSort(defaultSort(next));
    setOrder("desc");
    setPage(1);
  };
  const changeSort = (field: ItemSort, direction: SortOrder) => {
    setSort(field);
    setOrder(direction);
    setPage(1);
  };
  const sortProps = { sort, order, onSort: changeSort, onReset: () => changeSort(defaultSort(status), "desc") };

  return (
    <section aria-label={`Referencias de ${title}`} className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Referencias · {title}</h2>
          <p className="text-xs text-text-secondary">Con los mismos filtros de arriba. Días en base {filters.basis === "habiles" ? "hábil" : "calendario"}.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X aria-hidden="true" /> Cerrar
        </Button>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border">
        <div role="tablist" aria-label="Estado de la referencia" className="flex flex-wrap">
          {TABS.map((tab) => (
            <ViewTab key={tab.status || "all"} selected={tab.status === status} onSelect={() => choose(tab.status)} controls={panelId}>
              <span className="whitespace-nowrap">{tab.label}</span>
            </ViewTab>
          ))}
        </div>
        <div className="relative mb-2 w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
          <Input
            type="search"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPage(1);
            }}
            placeholder="Referencia o descripción"
            aria-label="Buscar por referencia o descripción"
            className="pl-9"
          />
        </div>
      </div>

      <div id={panelId} role="tabpanel">
        {query.isPending ? (
          <div className="h-60 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las referencias" />
        ) : query.isError && !result ? (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(query.error)}{" "}
            <button type="button" className="underline" onClick={() => query.refetch()}>
              Reintentar
            </button>
          </p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-secondary">Ninguna referencia con este estado y estos filtros.</p>
        ) : (
          <div className={cn("space-y-2", query.isPlaceholderData && "opacity-60")}>
            {/*
              Thirteen columns folded into six, so the table fits without a sideways scroll: the
              product carries its SKU and maker; supplier and group share a cell; each figure carries
              its units under it; the status carries the days and the last sale. Below md it is a card
              per reference.
            */}
            <table className="hidden w-full table-fixed text-left text-sm md:table">
              <caption className="sr-only">Referencias de {title}</caption>
              <colgroup>
                {where && <col style={{ width: "5.5rem" }} />}
                <col />
                <col className="hidden xl:table-column" style={{ width: "24%" }} />
                <col style={{ width: "8.5rem" }} />
                <col style={{ width: "8.5rem" }} />
                <col style={{ width: "11rem" }} />
              </colgroup>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  {where && (
                    <SortHeader
                      label={byWarehouse ? "Bodega" : "C.O."}
                      fields={byWarehouse ? [["warehouse", "Bodega"], ["co", "C.O."]] : [["co", "C.O."]]}
                      {...sortProps}
                    />
                  )}
                  <SortHeader
                    label="Producto"
                    fields={[
                      ["sku", "Referencia"],
                      ["description", "Descripción"],
                    ]}
                    {...sortProps}
                  />
                  <SortHeader label="Proveedor y grupo" className="hidden xl:table-cell" {...sortProps} />
                  <SortHeader
                    label="Inventario"
                    title="Inventario a costo de los segmentos elegidos, y sus unidades"
                    fields={[
                      ["value", "Valor"],
                      ["qty", "Unidades"],
                    ]}
                    className="text-right"
                    {...sortProps}
                  />
                  <SortHeader label="Venta a costo" title="Venta a costo de la ventana, y las unidades vendidas" fields={[["cost", "Venta a costo"]]} className="text-right" {...sortProps} />
                  <SortHeader label="Estado y días" title="Estado, días de inventario y última venta" fields={[["days", "Días"]]} {...sortProps} />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item, index) => (
                  <tr key={`${item.co}-${item.warehouse ?? ""}-${item.sku ?? index}`} className="hover:bg-primary-subtle">
                    {where && (
                      <td className={cn(td, "tabular-nums")}>
                        {byWarehouse ? <span className="font-mono text-xs">{item.warehouse ?? "—"}</span> : item.co}
                        {byWarehouse && <span className="block text-xs text-text-secondary">C.O. {item.co}</span>}
                      </td>
                    )}
                    <td className={td}>
                      <Product item={item} />
                      {/* Below xl the supplier column is gone: its name rides here. */}
                      <span className="block truncate text-xs text-text-secondary xl:hidden" title={item.supplier ?? undefined}>
                        {item.supplier ?? "Sin proveedor"}
                      </span>
                    </td>
                    <td className={cn(td, "hidden xl:table-cell")}>
                      <SupplierGroup item={item} />
                    </td>
                    {/* One reference is often under a million: in millions it would read $0 M. */}
                    <td className={cn(td, "text-right tabular-nums")}>
                      {formatCop(item.stock)}
                      <span className="block text-xs text-text-secondary">{formatUnits(item.qty)} und.</span>
                    </td>
                    <td className={cn(td, "text-right tabular-nums")}>
                      {formatCop(item.cost)}
                      <span className="block text-xs text-text-secondary">{formatUnits(item.qty_sold)} vendidas</span>
                    </td>
                    <td className={td}>
                      <StatusDays item={item} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-border md:hidden" aria-label={`Referencias de ${title}`}>
              {rows.map((item, index) => (
                <li key={`${item.co}-${item.warehouse ?? ""}-${item.sku ?? index}`} className="space-y-2 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Product item={item} />
                    </div>
                    {where && (
                      <span className="shrink-0 text-xs tabular-nums text-text-secondary">{byWarehouse ? `${item.warehouse ?? "—"} · C.O. ${item.co}` : `C.O. ${item.co}`}</span>
                    )}
                  </div>
                  <SupplierGroup item={item} />
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-text-secondary">Inventario</dt>
                      <dd className="tabular-nums">
                        {formatCop(item.stock)}
                        <span className="block text-xs text-text-secondary">{formatUnits(item.qty)} und.</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-text-secondary">Venta a costo</dt>
                      <dd className="tabular-nums">
                        {formatCop(item.cost)}
                        <span className="block text-xs text-text-secondary">{formatUnits(item.qty_sold)} vendidas</span>
                      </dd>
                    </div>
                  </dl>
                  <StatusDays item={item} />
                </li>
              ))}
            </ul>
            {result && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs tabular-nums text-text-secondary">
                  {formatCount(result.total)} {result.total === 1 ? "referencia" : "referencias"}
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

/** «10360 · ACEITE GIRASOL 3000 ML», with the maker under it. */
function Product({ item }: { item: InventoryItem }) {
  return (
    <>
      <span className="line-clamp-2" title={item.description ?? undefined}>
        <span className="font-mono text-xs">{item.sku ?? "—"}</span>
        {item.description && <> · {item.description}</>}
      </span>
      {item.manufacturer && <span className="block truncate text-xs text-text-secondary">{item.manufacturer}</span>}
    </>
  );
}

/** The supplier with its code, and the product group under it. */
function SupplierGroup({ item }: { item: InventoryItem }) {
  const group = [item.category, item.subcategory, item.line].filter(Boolean).join(" · ");
  const supplier = item.supplier ? `${item.supplier_code ? `${item.supplier_code} · ` : ""}${item.supplier}` : "Sin proveedor";
  return (
    <>
      <span className="block truncate text-sm" title={supplier}>
        {supplier}
      </span>
      {group && (
        <span className="block truncate text-xs text-text-secondary" title={group}>
          {group}
        </span>
      )}
    </>
  );
}

/** The status badge, the days of inventory and the last sale. */
function StatusDays({ item }: { item: InventoryItem }) {
  const look = STATUS_LOOK[item.status] ?? { label: item.status, tone: "neutral" as const, help: "" };
  return (
    <div className="space-y-0.5">
      <Badge tone={look.tone} title={look.help}>
        {look.label}
      </Badge>
      <span className="block text-xs tabular-nums text-text-secondary">{item.days === null ? "Sin días de inventario" : `${formatDays(item.days)} días de inventario`}</span>
      <span className="block whitespace-nowrap text-xs tabular-nums text-text-secondary">
        {item.last_sale ? `Última venta ${formatDay(item.last_sale)}` : "Sin venta registrada"}
      </span>
    </div>
  );
}
