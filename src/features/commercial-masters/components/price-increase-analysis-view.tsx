"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, CloudOff, FileDown, FileSpreadsheet, FileX2, Loader2, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";

import CostIncrementCheck from "@/features/costs/components/cost-increment-check";
import { incrementNote } from "@/features/costs/lib/format";

import FilterPanel from "@/shared/components/filter-panel";
import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker } from "@/shared/components/ui/date-range-picker";
import { Field } from "@/shared/components/ui/field";
import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { formatCop } from "@/features/supports/lib/format";

import { ANALYSIS_MONTH_EMPTY, FILTER_LOADING, FILTER_TEXTS, SEARCH_TEXTS, monthOptionLabel } from "../config/filter-texts";
import { useCanManageIncreases, useGenerateAnalysisNotice, usePriceIncreaseAnalysis, usePriceIncreaseOptions } from "../hooks/use-commercial-masters";
import { monthDays } from "../services/commercial-masters.service";
import type {
  AnalysisFilters,
  AnalysisPeriod,
  AnalysisSelection,
  AnalysisSort,
  AnalysisWindow,
  IncreaseScope,
  IncreaseStatus,
  ReferenceAnalysis,
  SiesaLoadSource,
} from "../types/price-increases.types";
import { INCREASE_STATUS, describePeriod, formatChange, formatIncreaseDay, formatMonth } from "./increase-format";
import { IncreaseScopeFilters, ScopeNote, useIncreaseScope } from "./increase-scope-filters";
import IncreaseSupplierFilter from "./increase-supplier-filter";
import ReferenceIncreasesDialog from "./reference-increases-dialog";
import SiesaLoadDialog from "./siesa-load-dialog";

const PAGE_SIZE = 50;
/** The API takes up to 2.000 references at once, picked or of the filter. */
const MAX_PICKS = 2000;
const numberFormat = new Intl.NumberFormat("es-CO");
const PERIODS: { value: AnalysisPeriod; label: string }[] = [
  { value: "1m", label: "Último mes" },
  { value: "12m", label: "Último año" },
  { value: "24m", label: "2 años" },
  { value: "all", label: "Todo el histórico" },
];
const DEFAULT_WINDOW: AnalysisWindow = { kind: "preset", period: "12m" };
/** The movement filter, in plural: what the references did in the period. */
const MOVEMENT_FILTERS: { value: IncreaseStatus; label: string }[] = [
  { value: "subio", label: "Subieron" },
  { value: "bajo", label: "Bajaron" },
  { value: "estable", label: "Estables" },
];

/**
 * How much each reference moved in a period, by when its increases took
 * effect: the last year by default; the last month, two years, the whole
 * history, one calendar month or a range of days. The period in words, four
 * figures for it, the movement as chips that filter (with counts), and one row
 * per reference sorted by how much it went up. References are typed; the
 * supplier is picked from a list. A row opens the reference's whole history
 * with a chart of its cost.
 */
export default function PriceIncreaseAnalysisView() {
  const [period, setPeriod] = useState<AnalysisWindow>(DEFAULT_WINDOW);
  const [movement, setMovement] = useState<IncreaseStatus | "">("");
  const [text, setText] = useState("");
  const [supplier, setSupplier] = useState("");
  const [sort, setSort] = useState<AnalysisSort>("accumulated");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<ReferenceAnalysis | null>(null);
  const [scope, setScope] = useIncreaseScope();
  const q = useDebouncedValue(text.trim());
  const query = usePriceIncreaseAnalysis({ window: period, movement, q, supplier, ...scope, sort, order, page, size: PAGE_SIZE });
  const options = usePriceIncreaseOptions();
  const result = query.data;
  const rows = result?.items ?? [];
  const summary = result?.summary;
  const scoped = scope.co !== "" || scope.installation !== "";
  const filtered = q !== "" || supplier !== "" || movement !== "" || scoped;
  const supplierName = options.data?.suppliers.find((item) => item.code === supplier)?.name ?? supplier;
  const searchId = useId();
  const monthId = useId();
  const rangeId = useId();
  const months = (options.data?.months ?? []).map((item) => ({
    value: item.month,
    label: monthOptionLabel(formatMonth(item.month), item.references),
  }));

  const choose = (next: AnalysisWindow) => {
    setPeriod(next);
    setPage(1);
  };

  // The analysis' filters as the actions send them: the same ones the list was asked with.
  const filters: AnalysisFilters = {
    ...(period.kind === "preset" ? { period: period.period } : period.kind === "month" ? monthDays(period.month) : { since: period.from, until: period.to }),
    ...(q ? { q } : {}),
    ...(supplier ? { supplier } : {}),
    ...(movement ? { movement } : {}),
    ...(scope.co ? { co: scope.co } : {}),
    ...(scope.installation ? { installation: scope.installation } : {}),
  };
  // The picks belong to the filter they were made under: another filter starts empty.
  const filterKey = JSON.stringify(filters);
  const [picked, setPicked] = useState<{ key: string; skus: Set<string>; all: boolean }>({ key: "", skus: new Set(), all: false });
  const selection = picked.key === filterKey ? picked : { key: filterKey, skus: new Set<string>(), all: false };
  const pick = (skus: Set<string>, all = false) => setPicked({ key: filterKey, skus, all });
  const pageSkus = rows.map((item) => item.sku);
  const togglePage = (on: boolean) => {
    const next = new Set(selection.skus);
    for (const sku of pageSkus) {
      if (on) next.add(sku);
      else next.delete(sku);
    }
    pick(next);
  };
  const toggleSku = (sku: string) => {
    const next = new Set(selection.skus);
    if (next.has(sku)) next.delete(sku);
    else next.add(sku);
    pick(next);
  };
  const chosen: AnalysisSelection | null = selection.all ? { all: true, filters } : selection.skus.size > 0 ? { skus: [...selection.skus] } : null;
  const canManage = useCanManageIncreases();
  const notice = useGenerateAnalysisNotice();
  const [addIncrement, setAddIncrement] = useState(false);
  const [loading, setLoading] = useState<SiesaLoadSource | null>(null);
  const generateNotice = () =>
    chosen &&
    notice.mutate(
      { selection: chosen, addIncrement },
      {
        onSuccess: ({ rows: count, pending, increment }) =>
          toast.success(
            `Comunicado con ${numberFormat.format(count)} ${count === 1 ? "fila" : "filas"}${
              pending > 0 ? `: ${numberFormat.format(pending)} ${pending === 1 ? "pendiente" : "pendientes"} de SIESA` : ""
            }.${incrementNote(increment)}`
          ),
        onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
      }
    );

  const sortBy = (next: AnalysisSort) => {
    if (next === sort) setOrder((current) => (current === "desc" ? "asc" : "desc"));
    else {
      setSort(next);
      setOrder(next === "sku" ? "asc" : "desc");
    }
    setPage(1);
  };
  const changeScope = (next: IncreaseScope) => {
    setScope(next);
    setPage(1);
  };
  const clear = () => {
    setText("");
    setSupplier("");
    setMovement("");
    if (scoped) setScope({ co: "", installation: "" });
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Four fields of the same width, then the period and the movement as
          chips, one group at each end. */}
      <FilterPanel
        label="Filtros del análisis"
        columns="md:grid-cols-3 2xl:grid-cols-6"
        fields={
          <>
          <Field label={SEARCH_TEXTS.general.label} htmlFor={searchId}>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
              <Input
                id={searchId}
                type="search"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setPage(1);
                }}
                placeholder="Referencia o descripción"
                className="pl-9"
              />
            </div>
          </Field>
          <IncreaseSupplierFilter
            className="w-full"
            suppliers={options.data?.suppliers}
            value={supplier}
            onChange={(code) => {
              setSupplier(code);
              setPage(1);
            }}
          />
          <Field label={FILTER_TEXTS.increaseMonth.label} htmlFor={monthId}>
            <SearchableDropdown
              id={monthId}
              options={months}
              value={period.kind === "month" ? period.month : ""}
              onValueChange={(month) => choose(month ? { kind: "month", month } : DEFAULT_WINDOW)}
              placeholder={options.data ? ANALYSIS_MONTH_EMPTY : FILTER_LOADING}
              emptyMessage={FILTER_TEXTS.increaseMonth.noMatch}
              disabled={months.length === 0}
              clearLabel={FILTER_TEXTS.increaseMonth.clear}
            />
          </Field>
          <Field label={FILTER_TEXTS.dateRange.label} htmlFor={rangeId}>
            <DateRangePicker
              id={rangeId}
              label={FILTER_TEXTS.dateRange.label}
              placeholder={FILTER_TEXTS.dateRange.all}
              value={period.kind === "range" ? { from: period.from, to: period.to } : {}}
              onChange={({ from, to }) => choose(from && to ? { kind: "range", from, to } : DEFAULT_WINDOW)}
            />
          </Field>
          <IncreaseScopeFilters options={options.data} scope={scope} onChange={changeScope} />
          </>
        }
        chips={
          <div role="group" aria-label="Periodo" className="flex flex-wrap gap-2">
            {PERIODS.map((item) => (
              <ToggleChip
                key={item.value}
                active={period.kind === "preset" && period.period === item.value}
                onClick={() => choose({ kind: "preset", period: item.value })}
              >
                {item.label}
              </ToggleChip>
            ))}
          </div>
        }
        end={
          <div role="group" aria-label="Movimiento en el periodo" className="flex flex-wrap items-center gap-2">
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clear}>
                Limpiar filtros
              </Button>
            )}
            {MOVEMENT_FILTERS.map((item) => (
              <ToggleChip
                key={item.value}
                active={movement === item.value}
                onClick={() => {
                  setMovement((current) => (current === item.value ? "" : item.value));
                  setPage(1);
                }}
                count={summary?.movements[item.value]}
              >
                {item.label}
              </ToggleChip>
            ))}
          </div>
        }
      />

      <ScopeNote scope={scope} />

      {result && (
        <p className="text-sm" aria-live="polite">
          Alzas con fecha de incremento {describePeriod(result.since, result.until)}
          {supplier && <>, de {supplierName}</>}
          {q && <>, con «{q}» en la referencia o la descripción</>}.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-live="polite">
        <Figure label="Referencias con cambios" value={summary ? numberFormat.format(summary.references) : null} />
        <Figure label="Alzas" value={summary ? numberFormat.format(summary.increases) : null} />
        <Figure
          label="Alza típica"
          hint="La mediana de las alzas del periodo: un error de digitación no la arrastra como a un promedio."
          value={summary ? formatChange(summary.typical_increase_pct) : null}
        />
        <Figure
          label="Pendientes en SIESA"
          hint="Su última alza no tiene fecha de actualización en SIESA: el cotizador compara su costo nuevo."
          value={summary ? numberFormat.format(summary.pending) : null}
        />
      </dl>

      {query.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Calculando el análisis de alzas" />
      ) : query.isError && !result ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudo calcular el análisis de alzas"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => query.refetch()}>
                <RefreshCw aria-hidden="true" /> Reintentar
              </Button>
              {/* With a C.O. or installation the API needs the DWH (503 when it is down). */}
              {scoped && (
                <Button variant="outline" onClick={() => changeScope({ co: "", installation: "" })}>
                  Quitar C.O. e instalación
                </Button>
              )}
            </div>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : rows.length === 0 ? (
        filtered ? (
          <StatePanel icon={FileX2} title="Ninguna referencia coincide con los filtros" action={<Button variant="outline" onClick={clear}>Limpiar filtros</Button>}>
            Prueba con otro texto, otro proveedor, otro movimiento u otro periodo.
          </StatePanel>
        ) : (
          <StatePanel icon={FileX2} title="Ninguna referencia tuvo cambios en el periodo">
            Prueba con un periodo más largo, como «Último año» o «Todo el histórico», o carga el acumulado de alzas en el histórico.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", query.isPlaceholderData && "opacity-60")}>
          {/* The references for the notice and the SIESA load: picked by row, or every one of the filter. */}
          <div role="region" aria-label="Comunicado y cargue de las referencias" className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
            <span className="text-sm tabular-nums" aria-live="polite">
              {selection.all ? (
                <span className="font-medium">Todas las del filtro ({numberFormat.format(result?.total ?? 0)})</span>
              ) : selection.skus.size > 0 ? (
                <span className="font-medium">
                  {numberFormat.format(selection.skus.size)} {selection.skus.size === 1 ? "referencia seleccionada" : "referencias seleccionadas"}
                </span>
              ) : (
                <span className="text-text-secondary">Marca las referencias para el comunicado{canManage ? " o el plano de cargue" : ""}, o toma todas las del filtro.</span>
              )}
            </span>
            {!selection.all && result && (
              <Button variant="ghost" size="sm" className="max-md:h-11" onClick={() => pick(new Set(), true)} disabled={result.total > MAX_PICKS}>
                {result.total > MAX_PICKS
                  ? `El filtro trae más de ${numberFormat.format(MAX_PICKS)}: acótalo`
                  : `Seleccionar las ${numberFormat.format(result.total)} del filtro`}
              </Button>
            )}
            {chosen && (
              <Button variant="ghost" size="sm" className="max-md:h-11" onClick={() => pick(new Set())}>
                <X aria-hidden="true" /> Quitar selección
              </Button>
            )}
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <CostIncrementCheck checked={addIncrement} onChange={setAddIncrement} disabled={notice.isPending} />
              <Button
                variant="outline"
                className="max-md:h-11"
                onClick={generateNotice}
                disabled={!chosen || notice.isPending}
                title="Su alza más reciente del periodo, una fila por regional, estén o no en SIESA"
              >
                {notice.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />} Comunicado de alzas
              </Button>
              {canManage && (
                <Button
                  className="max-md:h-11"
                  onClick={() => chosen && setLoading({ analysis: chosen })}
                  disabled={!chosen}
                  title="Las alzas pendientes de SIESA de esas referencias, como lote de cargue"
                >
                  <FileSpreadsheet aria-hidden="true" /> Generar plano de cargue
                </Button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-max text-left text-sm">
              <caption className="sr-only">Análisis de alzas por referencia</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="w-10 py-2 pl-3 pr-0 align-middle">
                    <input
                      type="checkbox"
                      checked={selection.all || (pageSkus.length > 0 && pageSkus.every((sku) => selection.skus.has(sku)))}
                      ref={(element) => {
                        if (element) element.indeterminate = !selection.all && pageSkus.some((sku) => selection.skus.has(sku)) && !pageSkus.every((sku) => selection.skus.has(sku));
                      }}
                      onChange={(event) => togglePage(event.target.checked)}
                      disabled={selection.all}
                      aria-label="Seleccionar las referencias de esta página"
                      className="size-4 accent-[var(--primary)]"
                    />
                  </th>
                  <SortHeader label="Producto" column="sku" sort={sort} order={order} onSort={sortBy} />
                  <SortHeader label="Cambio en el periodo" column="accumulated" sort={sort} order={order} onSort={sortBy} numeric />
                  <SortHeader label="Alzas" column="increases" sort={sort} order={order} onSort={sortBy} numeric />
                  <SortHeader label="Cada cuánto" column="frequency" sort={sort} order={order} onSort={sortBy} numeric />
                  <SortHeader label="Última variación" column="last_change" sort={sort} order={order} onSort={sortBy} />
                  <th scope="col" className="px-3 py-2">En SIESA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => (
                  <AnalysisRow
                    key={item.sku}
                    item={item}
                    onOpen={() => setOpen(item)}
                    checked={selection.all || selection.skus.has(item.sku)}
                    pickable={!selection.all}
                    onToggle={() => toggleSku(item.sku)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">
                {numberFormat.format(result.total)} {result.total === 1 ? "referencia" : "referencias"} con cambios{" "}
                {describePeriod(result.since, result.until)}
              </span>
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

      <ReferenceIncreasesDialog item={open} scope={scope} onClose={() => setOpen(null)} />
      {canManage && <SiesaLoadDialog selection={loading} onClose={() => setLoading(null)} onGenerated={() => pick(new Set())} />}
    </div>
  );
}

/** A headline figure of the period: a number, not a chart. */
function Figure({ label, value, hint }: { label: string; value: string | null; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3" title={hint}>
      <dt className="text-sm font-semibold text-text-primary">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">
        {value ?? <span className="inline-block h-7 w-16 animate-pulse rounded bg-canvas-subtle align-middle" aria-label="Cargando" />}
      </dd>
    </div>
  );
}

function SortHeader({
  label,
  column,
  sort,
  order,
  onSort,
  numeric = false,
}: {
  label: string;
  column: AnalysisSort;
  sort: AnalysisSort;
  order: "asc" | "desc";
  onSort: (column: AnalysisSort) => void;
  numeric?: boolean;
}) {
  const active = sort === column;
  const Icon = !active ? ArrowUpDown : order === "desc" ? ArrowDown : ArrowUp;
  return (
    <th scope="col" aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined} className={cn("px-3 py-2", numeric && "text-right")}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          "inline-flex min-h-8 items-center gap-1 rounded-sm font-semibold uppercase tracking-[0.06em] hover:text-text-primary max-md:min-h-11",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          active && "text-text-primary"
        )}
      >
        {label}
        <Icon className="size-3 shrink-0" aria-hidden="true" />
      </button>
    </th>
  );
}

function AnalysisRow({
  item,
  onOpen,
  checked,
  pickable,
  onToggle,
}: {
  item: ReferenceAnalysis;
  onOpen: () => void;
  checked: boolean;
  /** False while «todas las del filtro» holds: every row goes. */
  pickable: boolean;
  onToggle: () => void;
}) {
  const last = item.last_status ? INCREASE_STATUS[item.last_status] : null;
  const start = toNumber(item.start_cost);
  const end = toNumber(item.end_cost);
  return (
    <tr className="h-10 cursor-pointer align-top hover:bg-primary-subtle" onClick={onOpen}>
      <td className="py-2 pl-3 pr-0" onClick={(event) => event.stopPropagation()}>
        <input
          type="checkbox"
          checked={checked}
          disabled={!pickable}
          onChange={onToggle}
          aria-label={`Seleccionar la referencia ${item.sku}`}
          className="size-4 accent-[var(--primary)]"
        />
      </td>
      <td className="max-w-80 px-3 py-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          className="block max-w-full truncate rounded-sm text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          title={item.description ?? undefined}
        >
          <span className="font-mono text-[13px]">{item.sku}</span>
          {item.description && <span className="text-text-secondary"> · {item.description}</span>}
          <span className="sr-only">. Ver su histórico</span>
        </button>
        <span className="block truncate text-xs text-text-secondary">{item.supplier_name ?? "—"}</span>
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
        <span className="block font-semibold">{formatChange(item.accumulated_pct)}</span>
        {start !== null && end !== null && (
          <span className="block text-xs text-text-secondary">
            {formatCop(String(start))} → {formatCop(String(end))}
          </span>
        )}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{item.increases}</td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{item.frequency_days === null ? "—" : `${item.frequency_days} días`}</td>
      <td className="whitespace-nowrap px-3 py-2">
        <span className="flex items-center gap-2">
          {last ? <Badge tone={last.tone}>{last.label}</Badge> : "—"}
          <span className="tabular-nums">{formatChange(item.last_change_pct)}</span>
        </span>
        <span className="block text-xs text-text-secondary">{formatIncreaseDay(item.last_increased_on)}</span>
      </td>
      <td className="px-3 py-2">{item.is_pending ? <Badge tone="info">Pendiente</Badge> : <span className="text-text-secondary">Al día</span>}</td>
    </tr>
  );
}
