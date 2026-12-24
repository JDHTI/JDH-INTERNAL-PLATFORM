"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronDown, CloudOff, RefreshCw } from "lucide-react";

import ProductFilterFields from "@/features/inventory/components/product-filter-fields";
import { useInventoryOptions } from "@/features/inventory/hooks/use-inventory";
import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import PageHeader from "@/shared/components/page-header";
import PeriodFilter from "@/shared/components/period-filter";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber, type Decimal } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { useSummary360 } from "../hooks/use-summary-360";
import { formatDay, formatMillions, formatOneDecimal, formatShare, formatWhen, shareOf } from "../lib/format";
import type { MarginColumn, Summary360, Summary360Filters } from "../types/summary-360.types";
import StockSalesChart from "./stock-sales-chart";

const DEFAULTS: Summary360Filters = {
  year: new Date().getFullYear(),
  month: null,
  co: "",
  category: "",
  subcategory: "",
  line: "",
  manufacturer: "",
  supplier: "",
  channel: "",
};

/**
 * Resumen 360: the stock, its days, the capital tied up in it and what is owed
 * to suppliers, next to the sales, the pending orders and the purchases of a
 * year or a month, with the margins of the month and the period and the stock
 * against the cost of sales month by month. Read only; what still waits for a
 * rule says so instead of showing a number.
 */
export default function Summary360View() {
  const { area } = useParams<{ area: string }>();
  const [filters, setFilters] = useState<Summary360Filters>(DEFAULTS);
  const options = useInventoryOptions();
  const query = useSummary360(filters);
  const data = query.data;

  const change = (patch: Partial<Summary360Filters>) => setFilters((current) => ({ ...current, ...patch }));
  const atDefault = JSON.stringify(filters) === JSON.stringify(DEFAULTS);
  const center = options.data?.centers.find((item) => item.code === filters.co);
  const place = filters.co ? (center ? `${center.code} · ${center.name}` : filters.co) : "Nacional";

  return (
    <div className="space-y-6">
      <PageHeader title={`Resumen 360 · ${place}`} description={data ? <Freshness data={data} /> : "Inventario, capital, cuentas por pagar, ventas, ODC y compras en una página."} />

      <FilterPanel
        label="Filtros del resumen 360"
        columns="md:grid-cols-3 2xl:grid-cols-6"
        fields={<ProductFilterFields filters={filters} onChange={change} />}
        chips={
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            <PeriodFilter
              label="Período"
              wholeYearLabel="Año completo"
              value={{ year: filters.year, month: filters.month }}
              onChange={(next) => change({ year: next.year ?? DEFAULTS.year, month: next.month })}
            />
            <div className="w-full space-y-1 sm:w-56">
              <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
                Centro de operación
              </span>
              <OptionFilter
                label="Centro de operación"
                allLabel="Todos (nacional)"
                value={filters.co}
                options={(options.data?.centers ?? []).map((item) => ({ value: item.code, label: `${item.code} · ${item.name}` }))}
                loading={options.isPending}
                onChange={(co) => change({ co })}
              />
            </div>
          </div>
        }
        end={
          !atDefault && (
            <Button variant="ghost" size="sm" onClick={() => setFilters(DEFAULTS)} title="Vuelve al año en curso, nacional y sin filtros de producto">
              Limpiar filtros
            </Button>
          )
        }
      />

      {!data && !query.isError ? (
        <div className="space-y-4" aria-busy="true" aria-label="Cargando el resumen">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="h-28 animate-pulse rounded-lg bg-canvas-subtle" />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" />
        </div>
      ) : !data ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudo leer el resumen"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)} La consulta se hace en vivo contra el DWH; si estaba ocupado, reintenta en un momento.
        </StatePanel>
      ) : (
        <div className={cn("space-y-6", query.isFetching && "opacity-60")}>
          {query.isError && (
            <p role="alert" className="text-sm text-danger">
              No se pudo actualizar con los filtros nuevos: {errorMessage(query.error)}{" "}
              <button type="button" className="underline" onClick={() => query.refetch()}>
                Reintentar
              </button>
            </p>
          )}
          <Cards data={data} onReload={() => query.refetch()} />
          <MarginsTable data={data} place={filters.co ? place : null} area={area} />
          <section aria-label="Inventario de cierre contra ventas a costo" className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold">Inventario de cierre vs ventas a costo por mes</h2>
            <StockSalesChart monthly={data.monthly} />
          </section>
          {data.to_define.length > 0 && <ToDefine items={data.to_define} />}
        </div>
      )}
    </div>
  );
}

/** Which cut of the stock the page reads and when the purchase orders were photographed. */
function Freshness({ data }: { data: Summary360 }) {
  const stock = data.stock
    ? data.stock.as_of === "hoy"
      ? `Inventario: a la fecha (corte ${formatDay(data.stock.cutoff_date)})`
      : `Inventario: al cierre del ${formatDay(data.stock.cutoff_date)}`
    : "Inventario: sin corte en el período";
  return (
    <>
      {stock} · Foto de ODC: {formatWhen(data.pending_orders.read_at)}
    </>
  );
}

function Cards({ data, onReload }: { data: Summary360; onReload: () => void }) {
  const { period, stock, committed_capital: committed, payables, net_capital: net, sales, pending_orders: pending, purchases } = data;
  const range = `${formatDay(period.since)} a ${formatDay(period.until)}`;
  const gmroi = data.to_define.find((item) => item.key === "gmroi");
  const oldPending = (toNumber(pending.older_than_30_value) ?? 0) > 0;

  return (
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <Card label="Inventario a costo" value={stock ? formatMillions(stock.total) : "—"}>
        {stock ? `Vendible ${formatMillions(stock.sellable)}` : "Sin corte de inventario en el período"}
      </Card>
      <Card label="Días de inventario" value={formatOneDecimal(data.inventory_days)}>
        Inventario vendible ÷ venta a costo diaria del período ({period.days} días)
      </Card>
      <Card label="Capital comprometido" value={formatMillions(committed.total)}>
        Inventario + {formatMillions(committed.pending_orders)} en ODC
      </Card>
      <Card label="Capital neto en inventario" value={net ? formatMillions(net.value) : "—"}>
        {net ? (
          <>
            Inventario {formatMillions(net.sellable)} − por pagar {formatMillions(net.payables)} (corte {formatDay(net.payables_cutoff)})
            <span className="mt-0.5 block text-[11px]">{net.note}</span>
          </>
        ) : (
          "Solo nacional, sin filtros"
        )}
      </Card>
      <Card label="Cuentas por pagar a proveedores" value={payables ? formatMillions(payables.value) : "—"}>
        {payables ? (
          <>
            Con IVA · días de pago ≈ {formatOneDecimal(payables.payment_days)} vs {formatOneDecimal(data.inventory_days)} días de inventario
          </>
        ) : (
          <>
            {data.warnings[0] ?? "Las cuentas por pagar no llegaron."}{" "}
            <button type="button" onClick={onReload} className="rounded-sm font-medium text-text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:inline-flex max-md:min-h-11 max-md:items-center">
              Recargar
            </button>
          </>
        )}
      </Card>
      <Card label={`Ventas a costo · ${range}`} value={formatMillions(sales.cost)}>
        Venta {formatMillions(sales.sales)} · margen bruto {formatShare(sales.gross_margin_pct)}
      </Card>
      <Card label="ODC pendientes" value={formatMillions(pending.value)}>
        {pending.lines.toLocaleString("es-CO")} {pending.lines === 1 ? "línea" : "líneas"} ·{" "}
        <span className={cn(oldPending && "text-danger")}>{formatMillions(pending.older_than_30_value)} con más de 30 días</span>
      </Card>
      <Card label={`Compras ingresadas · ${range}`} value={formatMillions(purchases.net)}>
        Valor antes de IVA, neto de devoluciones · importación {formatMillions(purchases.imports)}
      </Card>
      <Card label="GMROI" value="Por definir" pending>
        {gmroi && <span className="text-[11px]">{gmroi.reason}</span>}
      </Card>
      <Card label="GMROI compañía" value="Por definir" pending>
        {gmroi && <span className="text-[11px]">{gmroi.reason}</span>}
      </Card>
    </dl>
  );
}

function Card({ label, value, pending = false, children }: { label: string; value: string; pending?: boolean; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface p-3">
      <dt className="text-xs font-medium text-text-secondary">{label}</dt>
      <dd className="mt-1 space-y-0.5">
        <span className={cn("block font-semibold tabular-nums", pending ? "text-base text-text-secondary" : "text-2xl")}>{value}</span>
        {children && <span className="block text-xs text-text-secondary">{children}</span>}
      </dd>
    </div>
  );
}

type MarginRow = {
  label: string;
  field: keyof Pick<
    MarginColumn,
    "sales" | "cost" | "gross_margin" | "tactical_supports" | "supplier_notes" | "recomposed_margin" | "logistics_expense" | "margin_after_logistics"
  >;
  /** A result line: bold, with a rule above. */
  strong?: boolean;
};

const MARGIN_ROWS: MarginRow[] = [
  { label: "Venta (antes de IVA)", field: "sales" },
  { label: "Venta a costo", field: "cost" },
  { label: "Margen bruto", field: "gross_margin", strong: true },
  { label: "+ Apoyos tácticos", field: "tactical_supports" },
  { label: "+ Notas de proveedor", field: "supplier_notes" },
  { label: "Margen recompuesto", field: "recomposed_margin", strong: true },
  { label: "Gasto logístico asignado", field: "logistics_expense" },
  { label: "Margen después de logística", field: "margin_after_logistics", strong: true },
];

/**
 * The month and the period side by side for a whole year, the period alone
 * for a month, each figure with its share of the sale. The lines after the gross margin come as a dash until their rule is
 * defined; the footnote says so.
 */
function MarginsTable({ data, place, area }: { data: Summary360; place: string | null; area: string }) {
  // With one month chosen, the month and the period are the same: only the period's column shows.
  const columns = data.period.month === null ? [data.margins.month, data.margins.period] : [data.margins.period];
  const td = "whitespace-nowrap px-3 py-2 text-right tabular-nums";
  return (
    <section aria-label="Márgenes" className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold">{place ? `Márgenes de ${place}` : "Márgenes nacionales"}</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">Venta, costo y márgenes del mes y del período, con su porcentaje de la venta</caption>
          <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2">
                Concepto
              </th>
              {columns.map((column) => (
                <th key={column.label} scope="colgroup" colSpan={2} className="px-3 py-2 text-right normal-case tracking-normal">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {MARGIN_ROWS.map((row) => (
              <tr key={row.field} className={cn(row.strong && "font-semibold")}>
                <th scope="row" className={cn("px-3 py-2 text-left", row.strong ? "font-semibold" : "font-normal")}>
                  {row.label}
                </th>
                {columns.map((column) => (
                  <MarginCells key={column.label} value={column[row.field]} sales={column.sales} showShare={row.field !== "sales"} className={td} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-secondary">
        Margen recompuesto, gasto logístico y margen después de logística: por definir.{" "}
        <Link href={`/${area}/ventas-margenes`} className="rounded-sm font-medium text-text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          Detalle completo en Ventas y márgenes
        </Link>
      </p>
    </section>
  );
}

function MarginCells({ value, sales, showShare, className }: { value: Decimal | null; sales: Decimal; showShare: boolean; className: string }) {
  return (
    <>
      <td className={className}>{value === null ? "—" : formatMillions(value)}</td>
      <td className={cn(className, "text-text-secondary")}>{showShare && value !== null ? formatShare(shareOf(value, sales)) : ""}</td>
    </>
  );
}

/** What the page cannot show yet and why, folded: it is there for whoever asks. */
function ToDefine({ items }: { items: Summary360["to_define"] }) {
  return (
    <details className="group rounded-lg border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11 [&::-webkit-details-marker]:hidden">
        Por definir ({items.length})
        <ChevronDown className="size-4 text-text-secondary transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <ul className="space-y-3 border-t border-border px-4 py-3">
        {items.map((item) => (
          <li key={item.key} className="space-y-0.5 text-sm">
            <span className="block font-medium">{item.label}</span>
            <span className="block text-text-secondary">{item.reason}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
