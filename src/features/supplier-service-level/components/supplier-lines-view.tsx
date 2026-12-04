"use client";

import { useState } from "react";
import { CalendarClock, CloudOff, FileX2, RefreshCw, Search, Tags } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import Pager from "@/shared/components/pager";
import type { SortOrder } from "@/shared/components/sort-header";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker, formatIsoRange } from "@/shared/components/ui/date-range-picker";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useSupplierLevelOptions, useSupplierLines, useSupplierReasons } from "../hooks/use-supplier-service-level";
import { LINE_STATUS, formatCompactCop, formatPct, formatWhen } from "../lib/format";
import type {
  LineFilters,
  LineSort,
  LineStatus,
  ReasonKind,
  SupplierKpis,
  SupplierLevelPermissions,
  SupplierLine,
} from "../types/supplier-service-level.types";
import LeadTimesDialog from "./lead-times-dialog";
import { BulkReasonDialog, NoteDialog, OriginalOrderDialog, type BulkReason } from "./line-dialogs";
import SupplierLinesTable from "./supplier-lines-table";
import SupplierReasonsDialog from "./supplier-reasons-dialog";

const PAGE_SIZE = 50;
const MAX_AT_ONCE = 500;
const count = new Intl.NumberFormat("es-CO");

const EMPTY: LineFilters = {
  since: "",
  until: "",
  co: "",
  supplier: "",
  document: "",
  q: "",
  status: "",
  delay_reason: "",
  shortage_reason: "",
  dates_to_review: false,
};

const STATUS_OPTIONS = (Object.keys(LINE_STATUS) as LineStatus[]).map((key) => ({ value: key, label: LINE_STATUS[key].label }));

/**
 * Whether the suppliers delivered the fulfilled purchase orders on time and
 * complete, line by line, and why not. The rules (the date that counts, the
 * deadline, the status) are the API's: the screen shows what it answers.
 */
export default function SupplierLinesView({ permissions }: { permissions: SupplierLevelPermissions }) {
  const canManage = permissions.can_manage;
  const [filters, setFilters] = useState<LineFilters>(EMPTY);
  const [sort, setSort] = useState<LineSort>("days_late");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [noteLine, setNoteLine] = useState<SupplierLine | null>(null);
  const [originalLine, setOriginalLine] = useState<SupplierLine | null>(null);
  const [bulk, setBulk] = useState<BulkReason | null>(null);
  const [dialog, setDialog] = useState<"reasons" | "lead-times" | null>(null);

  const q = useDebouncedValue(filters.q.trim());
  const document = useDebouncedValue(filters.document.trim());
  const applied = { ...filters, q, document };
  const query = useSupplierLines({ ...applied, sort, order, page, size: PAGE_SIZE });
  const options = useSupplierLevelOptions(filters.since, filters.until);
  const reasons = useSupplierReasons();
  const result = query.data;
  const rows = result?.items ?? [];
  const period = result ? formatIsoRange({ from: result.since, to: result.until }) : "";
  const filtered = JSON.stringify({ ...filters, since: "", until: "" }) !== JSON.stringify({ ...EMPTY });

  const change = (patch: Partial<LineFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };
  const clear = () => change({ ...EMPTY, since: filters.since, until: filters.until });
  const changeSort = (field: LineSort, direction: SortOrder) => {
    setSort(field);
    setOrder(direction);
    setPage(1);
  };

  // The selection belongs to the filter it was made under: another filter starts empty.
  const filterKey = JSON.stringify(applied);
  // The lines themselves are kept, across pages: a bulk reason only sends the ones its kind applies to.
  const [picked, setPicked] = useState<{ key: string; lines: Map<string, SupplierLine> }>({ key: "", lines: new Map() });
  const pickedLines = picked.key === filterKey ? picked.lines : new Map<string, SupplierLine>();
  const selected = new Set(pickedLines.keys());
  const pageKeys = rows.map((row) => row.line_key);
  const selection = {
    selected,
    allChecked: pageKeys.length > 0 && pageKeys.every((key) => selected.has(key)),
    someChecked: pageKeys.some((key) => selected.has(key)),
    toggle: (lineKey: string) => {
      const next = new Map(pickedLines);
      const line = rows.find((row) => row.line_key === lineKey);
      if (next.has(lineKey)) next.delete(lineKey);
      else if (line) next.set(lineKey, line);
      setPicked({ key: filterKey, lines: next });
    },
    togglePage: (on: boolean) => {
      const next = new Map(pickedLines);
      for (const row of rows) {
        if (on) next.set(row.line_key, row);
        else next.delete(row.line_key);
      }
      setPicked({ key: filterKey, lines: next });
    },
  };
  const clearSelection = () => setPicked({ key: filterKey, lines: new Map() });
  const openBulk = (kind: ReasonKind) => {
    const lines = [...pickedLines.values()];
    const eligible = lines.filter((line) => (kind === "incumplimiento" ? line.status === "incumplida" : (toNumber(line.qty_pending) ?? 0) > 0));
    setBulk({ kind, lineKeys: eligible.map((line) => line.line_key), excluded: lines.length - eligible.length });
  };

  return (
    <div className="space-y-3">
      <FilterPanel
        label="Filtros del nivel de servicio de proveedores"
        columns="md:grid-cols-3 2xl:grid-cols-6"
        fields={
          <>
            <DateRangePicker
              value={filters.since ? { from: filters.since, to: filters.until } : result ? { from: result.since, to: result.until } : {}}
              max={toIso(new Date())}
              label="Fecha de cumplido"
              placeholder="Mes actual"
              onChange={(next) =>
                change({ since: next.from && next.to ? next.from : "", until: next.from && next.to ? next.to : "", co: "", supplier: "" })
              }
            />
            <OptionFilter
              label="Centro de operación"
              allLabel="Todos los C.O."
              value={filters.co}
              options={(options.data?.cos ?? []).map((co) => ({ value: co.code, label: co.name && co.name !== co.code ? `${co.code} · ${co.name}` : co.code }))}
              loading={options.isPending}
              onChange={(co) => change({ co })}
            />
            <OptionFilter
              label="Proveedor"
              allLabel="Todos los proveedores"
              value={filters.supplier}
              options={(options.data?.suppliers ?? []).map((supplier) => ({ value: supplier.code, label: `${supplier.name || supplier.code} · NIT ${supplier.code}` }))}
              loading={options.isPending}
              onChange={(supplier) => change({ supplier })}
            />
            <Input
              value={filters.document}
              onChange={(event) => change({ document: event.target.value })}
              placeholder="Nro orden: ODC-35123"
              aria-label="Número de orden"
            />
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
              <Input
                type="search"
                value={filters.q}
                onChange={(event) => change({ q: event.target.value })}
                placeholder="Referencia, descripción u orden"
                aria-label="Buscar por referencia, descripción, orden o referencia de la orden"
                className="pl-9"
              />
            </div>
            <OptionFilter
              label="Cumplimiento"
              allLabel="Todo cumplimiento"
              value={filters.status}
              options={STATUS_OPTIONS}
              loading={false}
              onChange={(status) => change({ status: status as LineFilters["status"] })}
            />
          </>
        }
        chips={
          <div role="group" aria-label="Pendientes de motivo y de revisión" className="flex flex-wrap gap-2">
            <ToggleChip
              active={filters.delay_reason === "none"}
              onClick={() => change({ delay_reason: filters.delay_reason === "none" ? "" : "none" })}
              count={result?.kpis.late_without_reason}
              title="Líneas incumplidas que aún no tienen motivo de incumplimiento"
            >
              Incumplidas sin motivo
            </ToggleChip>
            <ToggleChip
              active={filters.shortage_reason === "none"}
              onClick={() => change({ shortage_reason: filters.shortage_reason === "none" ? "" : "none" })}
              count={result?.kpis.pending_without_reason}
              title="Líneas con cantidad pendiente que aún no tienen motivo de faltante"
            >
              Faltantes sin motivo
            </ToggleChip>
            <ToggleChip
              active={filters.dates_to_review}
              onClick={() => change({ dates_to_review: !filters.dates_to_review })}
              count={result?.kpis.dates_to_review}
              title="Líneas cuya orden original hay que revisar"
            >
              Fechas por revisar
            </ToggleChip>
          </div>
        }
        end={
          <>
            {canManage && (
              <>
                <Button variant="outline" size="sm" onClick={() => setDialog("lead-times")}>
                  <CalendarClock aria-hidden="true" /> Tiempos de entrega
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDialog("reasons")}>
                  <Tags aria-hidden="true" /> Motivos
                </Button>
              </>
            )}
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clear}>
                Limpiar filtros
              </Button>
            )}
          </>
        }
      />

      <KpiCards kpis={result?.kpis} reviewing={filters.dates_to_review} onReview={() => change({ dates_to_review: !filters.dates_to_review })} />

      {canManage && selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2" role="region" aria-label="Líneas seleccionadas">
          <span className="text-sm tabular-nums">
            {count.format(selected.size)} {selected.size === 1 ? "línea seleccionada" : "líneas seleccionadas"}
            {selected.size > MAX_AT_ONCE && <span className="text-text-secondary"> · se asignan hasta {count.format(MAX_AT_ONCE)} a la vez</span>}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" className="max-md:h-11" onClick={clearSelection}>
              Quitar la selección
            </Button>
            <Button size="sm" className="max-md:h-11" disabled={selected.size > MAX_AT_ONCE} onClick={() => openBulk("incumplimiento")}>
              Motivo de incumplimiento
            </Button>
            <Button size="sm" className="max-md:h-11" disabled={selected.size > MAX_AT_ONCE} onClick={() => openBulk("faltante")}>
              Motivo de faltante
            </Button>
          </div>
        </div>
      )}

      {query.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las líneas" />
      ) : query.isError && !result ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron cargar las líneas"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : rows.length === 0 ? (
        result?.as_of === null ? (
          <StatePanel icon={FileX2} title="Todavía no hay órdenes copiadas">
            La plataforma copia las órdenes de compra cumplidas del DWH de lunes a sábado. Esta vista se llena con la primera copia.
          </StatePanel>
        ) : (
          <StatePanel
            icon={FileX2}
            title={filtered ? "Ninguna línea coincide con los filtros" : "No hay órdenes cumplidas en el periodo"}
            action={
              filtered ? (
                <Button variant="outline" onClick={clear}>
                  Limpiar filtros
                </Button>
              ) : undefined
            }
          >
            {period}.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", query.isPlaceholderData && "opacity-60")}>
          <SupplierLinesTable
            rows={rows}
            reasons={reasons.data}
            canManage={canManage}
            caption={`Líneas de órdenes de compra cumplidas, ${period}`}
            selection={canManage ? selection : undefined}
            sort={{ sort, order, onSort: changeSort, onReset: () => changeSort("days_late", "desc") }}
            onNote={setNoteLine}
            onOriginal={setOriginalLine}
          />
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs tabular-nums text-text-secondary">
                {count.format(result.total)} {result.total === 1 ? "línea" : "líneas"} · {period} · por fecha de cumplido
                {result.as_of && <> · Copia del DWH del {formatWhen(result.as_of)}</>}
              </p>
              <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={setPage} />
            </div>
          )}
          {query.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(query.error)}
            </p>
          )}
        </div>
      )}

      <NoteDialog line={noteLine} onClose={() => setNoteLine(null)} />
      <OriginalOrderDialog line={originalLine} onClose={() => setOriginalLine(null)} />
      <BulkReasonDialog bulk={bulk} reasons={reasons.data} onClose={() => setBulk(null)} onDone={clearSelection} />
      {canManage && (
        <>
          <SupplierReasonsDialog open={dialog === "reasons"} onClose={() => setDialog(null)} />
          <LeadTimesDialog open={dialog === "lead-times"} onClose={() => setDialog(null)} />
        </>
      )}
    </div>
  );
}

/** The area's three cards: lines on time, value received, and the order dates the platform corrected. */
function KpiCards({ kpis, reviewing, onReview }: { kpis: SupplierKpis | undefined; reviewing: boolean; onReview: () => void }) {
  if (!kpis) return <div className="h-32 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando los indicadores" />;
  return (
    <div className="grid gap-2 md:grid-cols-3">
      <Card title="Líneas" ratio={kpis.lines_ratio} ratioLabel="cumplidas a tiempo">
        <Figure label="Totales" value={count.format(kpis.lines)} />
        <Figure label="Cumplidas" value={count.format(kpis.on_time)} />
        <Figure label="Incumplidas" value={count.format(kpis.late)} />
        <Figure label="Sin entrada" value={count.format(kpis.no_entry)} muted />
        <Figure label="Sin tiempo de entrega" value={count.format(kpis.no_lead_time)} muted />
      </Card>
      <Card title="Valor" ratio={kpis.value_ratio} ratioLabel="del valor entregado">
        <Figure label="Total" value={formatCompactCop(kpis.value)} />
        <Figure label="Pendiente" value={formatCompactCop(kpis.value_pending)} />
      </Card>
      <section aria-label="Fechas de orden" className="space-y-2 rounded-lg border border-border bg-surface p-3">
        <h2 className="text-xs font-medium text-text-secondary">Fechas de orden</h2>
        <dl className="space-y-1 text-sm">
          <Figure label="Corregidas automáticamente" value={count.format(kpis.dates_automatic)} />
          <Figure label="Corregidas a mano" value={count.format(kpis.dates_manual)} />
        </dl>
        <button
          type="button"
          onClick={onReview}
          aria-pressed={reviewing}
          className={cn(
            "flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-sm",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11",
            reviewing ? "border-text-primary bg-canvas-subtle font-medium" : "border-border-control hover:bg-canvas-subtle"
          )}
          title={reviewing ? "Quitar el filtro de fechas por revisar" : "Ver solo las líneas con la fecha por revisar"}
        >
          <span>Por revisar</span>
          <span className="text-lg font-semibold tabular-nums">{count.format(kpis.dates_to_review)}</span>
        </button>
      </section>
    </div>
  );
}

function Card({ title, ratio, ratioLabel, children }: { title: string; ratio: SupplierKpis["lines_ratio"]; ratioLabel: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2 rounded-lg border border-border bg-surface p-3">
      <h2 className="text-xs font-medium text-text-secondary">{title}</h2>
      <p>
        <span className="text-2xl font-semibold tabular-nums">{formatPct(ratio)}</span>{" "}
        <span className="text-xs text-text-secondary">{ratioLabel}</span>
      </p>
      <dl className="space-y-1 text-sm">{children}</dl>
    </section>
  );
}

function Figure({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2", muted && "text-text-secondary")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
