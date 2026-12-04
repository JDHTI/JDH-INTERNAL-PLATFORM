"use client";

import { useId, useMemo, useState } from "react";
import { CloudOff, FileX2, RefreshCw, RotateCcw, Search, X } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import Pager from "@/shared/components/pager";
import SortHeader, { td, type SortOrder } from "@/shared/components/sort-header";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker, formatIsoRange } from "@/shared/components/ui/date-range-picker";
import { Input } from "@/shared/components/ui/input";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber, type Decimal } from "@/shared/lib/format";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useSupplierBoard, useSupplierBreakdown, useSupplierLevelOptions, useSupplierReasons } from "../hooks/use-supplier-service-level";
import { LINE_STATUS, formatCompactCop, formatCop, formatNumber, formatPct, formatWhen } from "../lib/format";
import type {
  AbcdClass,
  BoardDimension,
  BoardFilterName,
  BoardFilters,
  BoardGroup,
  BoardSort,
  LineStatus,
  OtifTotals,
} from "../types/supplier-service-level.types";

const count = new Intl.NumberFormat("es-CO");
const PAGE_SIZE = 20;

const EMPTY: BoardFilters = {
  since: "",
  until: "",
  co: "",
  supplier: "",
  sku: "",
  q: "",
  status: "",
  supplier_class: "",
  item_class: "",
  delay_reason: "",
  shortage_reason: "",
  delay_responsible: "",
  shortage_responsible: "",
};

/** What each filter is called in its chip. */
const FILTER_LABELS: Record<BoardFilterName, string> = {
  co: "C.O.",
  supplier: "Proveedor",
  sku: "Referencia",
  status: "Cumplimiento",
  supplier_class: "Clase del proveedor",
  item_class: "Clase de la referencia",
  delay_reason: "Motivo de incumplimiento",
  shortage_reason: "Motivo de faltante",
  delay_responsible: "Responsable del incumplimiento",
  shortage_responsible: "Responsable del faltante",
};

/** Names for values set from a table row, which a dropdown may not list (a reference, a supplier of another period). */
type FilterNames = Partial<Record<BoardFilterName, string>>;

const CLASS_OPTIONS = (["A", "B", "C", "D"] as AbcdClass[]).map((value) => ({ value, label: `Clase ${value}` }));
const STATUS_OPTIONS = (Object.keys(LINE_STATUS) as LineStatus[]).map((key) => ({ value: key, label: LINE_STATUS[key].label }));

function hasFilters(filters: BoardFilters): boolean {
  return (Object.keys(EMPTY) as (keyof BoardFilters)[]).some((key) => key !== "since" && key !== "until" && filters[key] !== "");
}

/**
 * The suppliers' board: quantities, purchase orders, delivery time, OTIF,
 * value and lines, the OTIF by C.O. and the tables. A click on a table row
 * narrows the whole board; «Restablecer filtros» takes every filter off but
 * the period, which only changes by hand.
 */
export default function SupplierBoard() {
  const [filters, setFilters] = useState<BoardFilters>(EMPTY);
  const [names, setNames] = useState<FilterNames>({});
  const q = useDebouncedValue(filters.q.trim());
  const applied = { ...filters, q };
  const query = useSupplierBoard(applied);
  const board = query.data;

  const change = (patch: Partial<BoardFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const drill = (patch: Partial<BoardFilters>, named: FilterNames) => {
    change(patch);
    setNames((current) => ({ ...current, ...named }));
  };
  const reset = () => {
    setFilters((current) => ({ ...EMPTY, since: current.since, until: current.until }));
    setNames({});
  };
  const onReset = hasFilters(filters) ? reset : null;

  return (
    <div className="space-y-4">
      <BoardFilterPanel filters={filters} onChange={change} names={names} period={board ? { since: board.since, until: board.until } : null} onReset={onReset} />

      {!board && !query.isError ? (
        <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el tablero" />
      ) : !board ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudo cargar el tablero"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : board.as_of === null && board.kpis.lines === 0 ? (
        <StatePanel icon={FileX2} title="Todavía no hay órdenes copiadas">
          La plataforma copia las órdenes de compra cumplidas del DWH de lunes a sábado. El tablero se llena con la primera copia.
        </StatePanel>
      ) : board.kpis.lines === 0 ? (
        <StatePanel
          icon={FileX2}
          title="Ninguna orden cumplida coincide con los filtros"
          action={
            onReset && (
              <Button variant="outline" onClick={onReset}>
                Restablecer filtros
              </Button>
            )
          }
        >
          {formatIsoRange({ from: board.since, to: board.until })}. Prueba con otro periodo o quita algún filtro.
        </StatePanel>
      ) : (
        <div className={cn("space-y-4", query.isPlaceholderData && "opacity-60")}>
          <BoardCards kpis={board.kpis} />
          <p className="text-xs text-text-secondary">
            {formatIsoRange({ from: board.since, to: board.until })} · por fecha de cumplido de la orden
            {board.as_of && <> · Copia del DWH del {formatWhen(board.as_of)}</>}
          </p>

          <div className="grid gap-4 xl:grid-cols-[1fr_2fr]">
            <Panel title="OTIF por C.O." note="On time × in full de las órdenes de cada C.O.; debajo, sus dos partes.">
              <OtifBars byCo={board.by_co} />
            </Panel>
            <Panel title="Detalle por C.O." note="Un clic en el C.O. filtra todo el tablero.">
              <CoTable byCo={board.by_co} onDrill={drill} />
            </Panel>
          </div>

          <Breakdowns
            title="Proveedores, clases ABCD y motivos"
            dimensions={TOP_DIMENSIONS}
            filters={applied}
            onDrill={drill}
            onReset={onReset}
          />
          <Breakdowns title="Referencias y cruces" dimensions={BOTTOM_DIMENSIONS} filters={applied} onDrill={drill} onReset={onReset} />
        </div>
      )}
    </div>
  );
}

function BoardFilterPanel({
  filters,
  onChange,
  names,
  period,
  onReset,
}: {
  filters: BoardFilters;
  onChange: (patch: Partial<BoardFilters>) => void;
  names: FilterNames;
  /** The period the API answered, shown while no other is picked. */
  period: { since: string; until: string } | null;
  onReset: (() => void) | null;
}) {
  const options = useSupplierLevelOptions(filters.since, filters.until);
  const reasons = useSupplierReasons();
  const loading = options.isPending;

  const reasonOptions = (kind: "incumplimiento" | "faltante") => [
    { value: "none", label: "Sin motivo" },
    ...(reasons.data ?? []).filter((reason) => reason.kind === kind).map((reason) => ({ value: reason.id, label: reason.name })),
  ];
  const responsibleOptions = useMemo(() => (options.data?.responsibles ?? []).map((name) => ({ value: name, label: name })), [options.data]);

  const valueName = (key: BoardFilterName, value: string): string => {
    switch (key) {
      case "co":
        return options.data?.cos.find((item) => item.code === value)?.name ?? names.co ?? value;
      case "supplier":
        return options.data?.suppliers.find((item) => item.code === value)?.name ?? names.supplier ?? value;
      case "delay_reason":
      case "shortage_reason":
        return value === "none" ? "Sin motivo" : (reasons.data?.find((reason) => reason.id === value)?.name ?? names[key] ?? value);
      case "status":
        return LINE_STATUS[value as LineStatus]?.label ?? value;
      case "supplier_class":
      case "item_class":
        return `Clase ${value}`;
      default:
        return names[key] ?? value;
    }
  };
  const active = (Object.keys(FILTER_LABELS) as BoardFilterName[]).filter((key) => filters[key] !== "");

  return (
    <FilterPanel
      label="Filtros del tablero de proveedores"
      columns="md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"
      fields={
        <>
          <DateRangePicker
            value={filters.since ? { from: filters.since, to: filters.until } : period ? { from: period.since, to: period.until } : {}}
            max={toIso(new Date())}
            label="Fecha de cumplido"
            placeholder="Mes actual"
            onChange={(next) =>
              // Clearing the period goes back to the current month; the C.O. and suppliers are the period's own.
              onChange({ since: next.from && next.to ? next.from : "", until: next.from && next.to ? next.to : "", co: "", supplier: "" })
            }
          />
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
            <Input
              type="search"
              value={filters.q}
              onChange={(event) => onChange({ q: event.target.value })}
              placeholder="Referencia, descripción u orden"
              aria-label="Buscar por referencia, descripción, orden o referencia de la orden"
              className="pl-9"
            />
          </div>
          <OptionFilter
            label="Centro de operación"
            allLabel="Todos los C.O."
            value={filters.co}
            options={(options.data?.cos ?? []).map((co) => ({ value: co.code, label: co.name && co.name !== co.code ? `${co.code} · ${co.name}` : co.code }))}
            loading={loading}
            onChange={(co) => onChange({ co })}
          />
          <OptionFilter
            label="Proveedor"
            allLabel="Todos los proveedores"
            value={filters.supplier}
            options={(options.data?.suppliers ?? []).map((supplier) => ({ value: supplier.code, label: `${supplier.name || supplier.code} · NIT ${supplier.code}` }))}
            loading={loading}
            onChange={(supplier) => onChange({ supplier })}
          />
          <OptionFilter
            label="Clase del proveedor"
            allLabel="Proveedor: toda clase"
            value={filters.supplier_class}
            options={CLASS_OPTIONS}
            loading={false}
            onChange={(next) => onChange({ supplier_class: next as BoardFilters["supplier_class"] })}
          />
          <OptionFilter
            label="Clase de la referencia"
            allLabel="Referencia: toda clase"
            value={filters.item_class}
            options={CLASS_OPTIONS}
            loading={false}
            onChange={(next) => onChange({ item_class: next as BoardFilters["item_class"] })}
          />
          <OptionFilter
            label="Cumplimiento"
            allLabel="Todo cumplimiento"
            value={filters.status}
            options={STATUS_OPTIONS}
            loading={false}
            onChange={(status) => onChange({ status: status as BoardFilters["status"] })}
          />
          <OptionFilter
            label="Motivo de incumplimiento"
            allLabel="Incumplimiento: todo motivo"
            value={filters.delay_reason}
            options={reasonOptions("incumplimiento")}
            loading={reasons.isPending}
            onChange={(delay_reason) => onChange({ delay_reason })}
          />
          <OptionFilter
            label="Motivo de faltante"
            allLabel="Faltante: todo motivo"
            value={filters.shortage_reason}
            options={reasonOptions("faltante")}
            loading={reasons.isPending}
            onChange={(shortage_reason) => onChange({ shortage_reason })}
          />
          <OptionFilter
            label="Responsable del incumplimiento"
            allLabel="Incumplimiento: todo responsable"
            value={filters.delay_responsible}
            options={responsibleOptions}
            loading={loading}
            onChange={(delay_responsible) => onChange({ delay_responsible })}
          />
          <OptionFilter
            label="Responsable del faltante"
            allLabel="Faltante: todo responsable"
            value={filters.shortage_responsible}
            options={responsibleOptions}
            loading={loading}
            onChange={(shortage_responsible) => onChange({ shortage_responsible })}
          />
        </>
      }
      chips={
        active.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Filtros aplicados">
            {active.map((key) => {
              const text = `${FILTER_LABELS[key]}: ${valueName(key, filters[key])}`;
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => onChange({ [key]: "" })}
                    aria-label={`Quitar el filtro ${text}`}
                    title={text}
                    className="inline-flex h-7 max-w-72 items-center gap-1 rounded-full border border-border-control bg-canvas-subtle pl-2.5 pr-1.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11"
                  >
                    <span className="truncate">{text}</span>
                    <X className="size-3.5 shrink-0 text-text-secondary" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )
      }
      end={
        onReset && (
          <Button variant="ghost" size="sm" onClick={onReset} title="Quita todos los filtros; el periodo se mantiene">
            Limpiar filtros
          </Button>
        )
      }
    />
  );
}

interface CardLook {
  label: string;
  ratio: Decimal | null;
  formula: string;
  rows: [label: string, value: string][];
}

/**
 * The six cards in the area's order. Each one leads with its indicator and a
 * bar as long as it, then the figures it comes from. The API sends no bands
 * for the suppliers, so the bar is neutral: a color would claim a threshold
 * nobody has set.
 */
function BoardCards({ kpis }: { kpis: OtifTotals }) {
  const cards: CardLook[] = [
    {
      label: "Cantidades",
      ratio: kpis.qty_ratio,
      formula: "Entregada / solicitada",
      rows: [
        ["Solicitada", formatNumber(kpis.qty)],
        ["Pendiente", formatNumber(kpis.qty_pending)],
        ["Entregada", formatNumber(kpis.qty_received)],
      ],
    },
    {
      label: "Órdenes de compra",
      ratio: kpis.in_full_ratio,
      formula: "Sin pendientes / emitidas (in full)",
      rows: [
        ["Emitidas", count.format(kpis.orders)],
        ["Sin pendientes (in full)", count.format(kpis.in_full)],
        ["Completas (OTIF)", count.format(kpis.otif)],
      ],
    },
    {
      label: "Tiempo de entrega",
      ratio: kpis.on_time_ratio,
      formula: "Entregadas a tiempo / admitidas",
      rows: [
        ["Órdenes admitidas", count.format(kpis.admitted)],
        ["Entregadas a tiempo", count.format(kpis.on_time)],
        ["Incumplidas", count.format(kpis.late)],
      ],
    },
    {
      label: "OTIF",
      ratio: kpis.otif_ratio,
      formula: "On time × in full",
      rows: [
        ["On time", formatPct(kpis.on_time_ratio)],
        ["In full", formatPct(kpis.in_full_ratio)],
        ["Valor solicitado", formatCompactCop(kpis.value)],
        ["Valor pendiente", formatCompactCop(kpis.value_pending)],
      ],
    },
    {
      label: "Valor",
      ratio: kpis.value_ratio,
      formula: "Entregado / solicitado",
      rows: [
        ["Solicitado", formatCompactCop(kpis.value)],
        ["Pendiente", formatCompactCop(kpis.value_pending)],
        ["Entregado", formatCompactCop(kpis.value_received)],
      ],
    },
    {
      label: "Líneas",
      ratio: kpis.lines_ratio,
      formula: "Entregadas / solicitadas",
      rows: [
        ["Solicitadas", count.format(kpis.lines)],
        ["Con pendiente", count.format(kpis.lines_pending)],
        ["Entregadas", count.format(kpis.lines_received)],
      ],
    },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      {cards.map((card) => (
        <section key={card.label} aria-label={card.label} className="min-w-0 space-y-2 rounded-lg border border-border bg-surface p-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">{card.label}</h2>
          <div className="space-y-1">
            <p className="text-2xl font-semibold tabular-nums">{formatPct(card.ratio)}</p>
            <Meter ratio={card.ratio} />
            <p className="text-xs text-text-secondary">{card.formula}</p>
          </div>
          <dl className="space-y-0.5 border-t border-border pt-2 text-xs">
            {card.rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-2">
                <dt className="text-text-secondary">{label}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** A bar as long as the fraction; empty without one. */
function Meter({ ratio, className }: { ratio: Decimal | null; className?: string }) {
  const width = Math.max(0, Math.min(1, toNumber(ratio) ?? 0)) * 100;
  return (
    <span className={cn("block h-1.5 overflow-hidden rounded-full bg-canvas-subtle", className)} aria-hidden="true">
      <span className="block h-full rounded-full bg-text-secondary" style={{ width: `${width}%` }} />
    </span>
  );
}

function Panel({ title, note, end, children }: { title: string; note?: string; end?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4" aria-label={title}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {note && <p className="text-xs text-text-secondary">{note}</p>}
        </div>
        {end}
      </header>
      {children}
    </section>
  );
}

const coName = (row: BoardGroup) => (row.name && row.name !== row.key ? `${row.key} · ${row.name}` : (row.key ?? "Sin C.O."));

/** The OTIF of each C.O., highest first, with its on time and in full written under it. */
function OtifBars({ byCo }: { byCo: BoardGroup[] }) {
  const rows = [...byCo].sort((a, b) => (toNumber(b.totals.otif_ratio) ?? -1) - (toNumber(a.totals.otif_ratio) ?? -1));
  if (rows.length === 0) return <p className="text-sm text-text-secondary">Sin órdenes en el periodo.</p>;
  return (
    <ul className="space-y-2.5" aria-label="OTIF por centro de operación">
      {rows.map((row) => (
        <li key={row.key ?? "none"} className="space-y-1 text-sm">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate">{coName(row)}</span>
            <span className="shrink-0 font-semibold tabular-nums">{formatPct(row.totals.otif_ratio)}</span>
          </span>
          <Meter ratio={row.totals.otif_ratio} className="h-2" />
          <span className="block text-xs tabular-nums text-text-secondary">
            On time {formatPct(row.totals.on_time_ratio)} · In full {formatPct(row.totals.in_full_ratio)} · {count.format(row.totals.orders)}{" "}
            {row.totals.orders === 1 ? "orden" : "órdenes"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CoTable({ byCo, onDrill }: { byCo: BoardGroup[]; onDrill: (patch: Partial<BoardFilters>, names: FilterNames) => void }) {
  if (byCo.length === 0) return <p className="text-sm text-text-secondary">Sin órdenes en el periodo.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <caption className="sr-only">Indicadores por centro de operación</caption>
        <thead className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
          <tr className="border-b border-border">
            <th scope="col" className="py-1.5 pr-2">C.O.</th>
            <th scope="col" className="px-2 py-1.5 text-right">Órdenes</th>
            <th scope="col" className="px-2 py-1.5 text-right">Cantidades</th>
            <th scope="col" className="px-2 py-1.5 text-right">Líneas</th>
            <th scope="col" className="px-2 py-1.5 text-right">Valor</th>
            <th scope="col" className="px-2 py-1.5 text-right">A tiempo</th>
            <th scope="col" className="px-2 py-1.5 text-right">In full</th>
            <th scope="col" className="py-1.5 pl-2 text-right">OTIF</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {byCo.map((row) => (
            <tr key={row.key ?? "none"}>
              <th scope="row" className="py-1.5 pr-2 font-normal">
                {row.key ? (
                  <button
                    type="button"
                    onClick={() => onDrill({ co: row.key ?? "" }, { co: row.name ?? row.key ?? "" })}
                    title={`Filtrar el tablero por ${coName(row)}`}
                    className="rounded-sm text-left font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {coName(row)}
                  </button>
                ) : (
                  "Sin C.O."
                )}
              </th>
              <td className="px-2 py-1.5 text-right tabular-nums">{count.format(row.totals.orders)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatPct(row.totals.qty_ratio)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatPct(row.totals.lines_ratio)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatPct(row.totals.value_ratio)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatPct(row.totals.on_time_ratio)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatPct(row.totals.in_full_ratio)}</td>
              <td className="py-1.5 pl-2 text-right font-semibold tabular-nums">{formatPct(row.totals.otif_ratio)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface DimensionLook {
  key: BoardDimension;
  label: string;
  column: string;
  /** What the count column counts, when it is not the lines. */
  counted?: "suppliers" | "items";
}

/** The upper table: who supplies, how the ABCD splits and why the lines fell short. */
const TOP_DIMENSIONS: DimensionLook[] = [
  { key: "supplier", label: "Valor por proveedor", column: "Proveedor" },
  { key: "supplier_class", label: "Proveedores por clase", column: "Clase", counted: "suppliers" },
  { key: "item_class", label: "Referencias por clase", column: "Clase", counted: "items" },
  { key: "supplier_item_class", label: "Proveedor × clase ABCD", column: "Proveedor y clase de referencias" },
  { key: "delay_reason", label: "Motivos de incumplimiento", column: "Motivo" },
  { key: "shortage_reason", label: "Motivos de faltante", column: "Motivo" },
];

/** The lower table: the references and the pairs that narrow two filters at once. */
const BOTTOM_DIMENSIONS: DimensionLook[] = [
  { key: "item", label: "Referencias", column: "Referencia" },
  { key: "supplier_item", label: "Proveedor × referencia", column: "Proveedor y referencia" },
  { key: "co_supplier", label: "C.O. × proveedor", column: "C.O. y proveedor" },
];

const REASON_DIMENSIONS: BoardDimension[] = ["delay_reason", "shortage_reason"];
const CLASS_DIMENSIONS: BoardDimension[] = ["supplier_class", "item_class"];

/** A row's first name. A reason row without a key is the lines it applies to without one. */
function rowName(row: BoardGroup, dimension: BoardDimension): string {
  if (row.key === null && REASON_DIMENSIONS.includes(dimension)) return "Sin motivo";
  if (CLASS_DIMENSIONS.includes(dimension)) return `Clase ${row.key ?? "—"}`;
  if (dimension === "co" || dimension === "co_supplier") return row.name && row.name !== row.key ? `${row.key} · ${row.name}` : (row.key ?? "Sin C.O.");
  return row.name || row.label || row.key || "Sin dato";
}

/** The second line of a pair, or the class and the key that help tell rows apart. */
function rowDetail(row: BoardGroup, dimension: BoardDimension): string | null {
  if (dimension === "supplier_item_class") return row.detail_key ? `Referencias clase ${row.detail_key}` : null;
  if (row.detail_key) return `${row.detail_key}${row.detail_name ? ` · ${row.detail_name}` : ""}`;
  if (REASON_DIMENSIONS.includes(dimension)) return row.responsible;
  if (dimension === "supplier") return [row.key ? `NIT ${row.key}` : null, row.supplier_class ? `Clase ${row.supplier_class}` : null].filter(Boolean).join(" · ") || null;
  if (dimension === "item") return [row.key, row.item_class ? `Clase ${row.item_class}` : null].filter(Boolean).join(" · ") || null;
  return null;
}

/**
 * The filters a row stands for, from the names the API sends (`filters`): the
 * key goes to the first, the detail key to the second. A reason without a key
 * filters the lines without one. The names are for the chips.
 */
function drillOf(row: BoardGroup, dimension: BoardDimension, names: (string | null)[]): { patch: Partial<BoardFilters>; names: FilterNames } | null {
  const [first, second] = names as [BoardFilterName | null | undefined, BoardFilterName | null | undefined];
  const value = row.key ?? (REASON_DIMENSIONS.includes(dimension) ? "none" : null);
  if (!first || value === null || (second && !row.detail_key)) return null;
  const patch: Partial<BoardFilters> = { [first]: value };
  const named: FilterNames = { [first]: first === "sku" ? `${row.key} · ${row.name ?? ""}`.trim() : rowName(row, dimension) };
  if (second && row.detail_key) {
    patch[second] = row.detail_key as never;
    named[second] = second === "sku" ? `${row.detail_key} · ${row.detail_name ?? ""}`.trim() : (row.detail_name ?? row.detail_key);
  }
  return { patch, names: named };
}

/**
 * One board table at a time, chosen by its tab. A click on a row's name
 * narrows the whole board with the filters the API says that table sets.
 */
function Breakdowns({
  title,
  dimensions,
  filters,
  onDrill,
  onReset,
}: {
  title: string;
  dimensions: DimensionLook[];
  filters: BoardFilters;
  onDrill: (patch: Partial<BoardFilters>, names: FilterNames) => void;
  /** Back to the board as it opens, period kept; null when it already is. */
  onReset: (() => void) | null;
}) {
  const [dimension, setDimension] = useState<BoardDimension>(dimensions[0].key);
  const [sort, setSort] = useState<BoardSort>("value");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const look = dimensions.find((item) => item.key === dimension)!;
  const query = useSupplierBreakdown({ ...filters, dimension, sort, order, page, size: PAGE_SIZE });
  const result = query.data;
  const rows = result?.items ?? [];
  const panelId = useId();

  const choose = (next: BoardDimension) => {
    setDimension(next);
    setSort("value");
    setOrder("desc");
    setPage(1);
  };
  const changeSort = (field: BoardSort, direction: SortOrder) => {
    setSort(field);
    setOrder(direction);
    setPage(1);
  };
  const sortProps = { sort, order, onSort: changeSort, onReset: () => changeSort("value", "desc") };
  const countLabel = look.counted === "suppliers" ? "Proveedores" : look.counted === "items" ? "Referencias" : "Líneas";

  return (
    <Panel
      title={title}
      note="Un clic en el nombre filtra todo el tablero; el filtro se quita desde su chip, arriba."
      end={
        <Button
          variant="outline"
          size="sm"
          className="max-md:h-11"
          onClick={onReset ?? undefined}
          disabled={onReset === null}
          title={onReset ? "Quita todos los filtros; el periodo se mantiene" : "El tablero ya está sin filtros"}
        >
          <RotateCcw aria-hidden="true" /> Restablecer filtros
        </Button>
      }
    >
      <div role="tablist" aria-label="Agrupar por" className="flex flex-wrap border-b border-border">
        {dimensions.map((item) => (
          <ViewTab key={item.key} selected={item.key === dimension} onSelect={() => choose(item.key)} controls={panelId}>
            <span className="whitespace-nowrap">{item.label}</span>
          </ViewTab>
        ))}
      </div>
      <div id={panelId} role="tabpanel" aria-label={look.label}>
        {query.isPending ? (
          <div className="h-60 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando la tabla" />
        ) : query.isError && !result ? (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(query.error)}
          </p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-secondary">Nada que agrupar con estos filtros.</p>
        ) : (
          <div className={cn("space-y-2", query.isPlaceholderData && "opacity-60")}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] table-fixed text-left text-sm">
                <caption className="sr-only">{look.label}</caption>
                <colgroup>
                  <col />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "8%" }} />
                </colgroup>
                <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <SortHeader
                      label={look.column}
                      fields={[
                        ["name", "Nombre"],
                        ["key", "Código"],
                      ]}
                      {...sortProps}
                    />
                    <SortHeader label="Valor solicitado" fields={[["value", "Valor solicitado"]]} className="text-right" {...sortProps} />
                    <SortHeader label="Valor pendiente" fields={[["value_pending", "Valor pendiente"]]} className="text-right" {...sortProps} />
                    <SortHeader label={countLabel} fields={look.counted ? [] : [["lines", "Líneas"]]} className="text-right" {...sortProps} />
                    <SortHeader label="A tiempo" title="Órdenes a tiempo / admitidas" fields={[["on_time", "A tiempo"]]} className="text-right" {...sortProps} />
                    <SortHeader label="In full" title="Órdenes sin pendientes / emitidas" fields={[["in_full", "In full"]]} className="text-right" {...sortProps} />
                    <SortHeader label="OTIF" title="On time × in full" fields={[["otif", "OTIF"]]} className="text-right" {...sortProps} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row, index) => {
                    const drill = drillOf(row, dimension, result?.filters ?? []);
                    const name = rowName(row, dimension);
                    const detail = rowDetail(row, dimension);
                    const counted = look.counted === "suppliers" ? row.totals.suppliers : look.counted === "items" ? row.totals.items : row.totals.lines;
                    return (
                      <tr key={`${row.key ?? "none"}-${row.detail_key ?? ""}-${index}`} className="hover:bg-primary-subtle">
                        <td className={td}>
                          <span className="flex min-w-0 items-center gap-1.5">
                            {drill ? (
                              <button
                                type="button"
                                onClick={() => onDrill(drill.patch, drill.names)}
                                title={`Filtrar el tablero por ${name}`}
                                className="block min-w-0 truncate rounded-sm text-left font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              >
                                {name}
                              </button>
                            ) : (
                              <span className="block min-w-0 truncate">{name}</span>
                            )}
                            {dimension === "supplier_item_class" && row.detail_key && <Badge tone="neutral">{row.detail_key}</Badge>}
                          </span>
                          {detail && (
                            <span className="block truncate text-xs text-text-secondary" title={detail}>
                              {detail}
                            </span>
                          )}
                        </td>
                        <td className={cn(td, "text-right tabular-nums")}>{formatCop(row.totals.value)}</td>
                        <td className={cn(td, "text-right tabular-nums")}>{formatCop(row.totals.value_pending)}</td>
                        <td className={cn(td, "text-right tabular-nums")}>{count.format(counted)}</td>
                        <td className={cn(td, "text-right tabular-nums")}>{formatPct(row.totals.on_time_ratio)}</td>
                        <td className={cn(td, "text-right tabular-nums")}>{formatPct(row.totals.in_full_ratio)}</td>
                        <td className={cn(td, "text-right font-semibold tabular-nums")}>{formatPct(row.totals.otif_ratio)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {result && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs tabular-nums text-text-secondary">
                  {count.format(result.total)} {result.total === 1 ? "fila" : "filas"}
                </span>
                <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={setPage} />
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
