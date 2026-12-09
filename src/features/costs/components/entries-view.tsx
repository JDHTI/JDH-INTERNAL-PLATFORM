"use client";

import { useState } from "react";
import { CloudOff, FileX2, ListChecks, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import FilterPanel from "@/shared/components/filter-panel";
import Pager from "@/shared/components/pager";
import BasePicker from "@/shared/components/pickers/base-picker";
import ReasonPicker from "@/shared/components/reason-picker";
import SortHeader, { td } from "@/shared/components/sort-header";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker, formatIsoRange, type IsoDateRange } from "@/shared/components/ui/date-range-picker";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useCostReasons, useEntries, useEntryOptions, useLatestEntryDate, useSetEntryReason } from "../hooks/use-costs";
import { ENTRY_STATUS, MAX_RANGE_DAYS, NOVELTY_STATUS, SUPPLIER_FILTER, addDays, formatThreshold, rangeDays, today } from "../lib/format";
import type { CostPermissions, CostReason, Entry, EntrySort, EntryStatus, SortOrder } from "../types/costs.types";
import {
  DifferenceCell,
  EntryCell,
  ProductCell,
  PurchaseCell,
  QuotationCell,
} from "./line-cells";
import EntryReasonsDialog from "./entry-reasons-dialog";
import { CoFilter, WarehouseFilter } from "./place-filters";
import ReasonFilter from "./reason-filter";

const PAGE_SIZE = 50;
/** The API's limit for one bulk reason. */
const MAX_AT_ONCE = 500;
const numberFormat = new Intl.NumberFormat("es-CO");
const timeFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

/** The API's default period: the last 30 days up to today. */
function defaultRange(): Required<IsoDateRange> {
  const until = today();
  return { from: addDays(until, -29), to: until };
}

/**
 * Each purchase entry against the supplier's quotation in force on its day.
 * Opens on every line of the last day the DWH loaded, so the screen is never
 * empty; a wider period is one pick away. Whoever manages the entries or the
 * novelties gives each line its one reason from the row itself.
 */
export default function EntriesView({ permissions }: { permissions: CostPermissions }) {
  // Null until someone picks a period: then the view follows the last loaded day.
  const [chosen, setChosen] = useState<Required<IsoDateRange> | null>(null);
  const latest = useLatestEntryDate();
  const latestRange = latest.data ? { from: latest.data, to: latest.data } : latest.isFetched || latest.isError ? defaultRange() : null;
  const range = chosen ?? latestRange;
  const onLatestDay = chosen === null && Boolean(latest.data);
  const [text, setText] = useState("");
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const [co, setCo] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [reasonId, setReasonId] = useState("");
  const [status, setStatus] = useState<EntryStatus | "">("");
  const [noveltyOnly, setNoveltyOnly] = useState(false);
  const [withoutReason, setWithoutReason] = useState(false);
  const [assigning, setAssigning] = useState<string[] | null>(null);
  const [sort, setSort] = useState<EntrySort>("date");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);

  const q = useDebouncedValue(text.trim());
  const coQuery = co;
  const warehouseQuery = warehouse;
  const canSetReasons = permissions.can_set_reasons;
  const reasons = useCostReasons();
  const tooLong = range !== null && rangeDays(range.from, range.to) > MAX_RANGE_DAYS;
  const ready = range !== null && !tooLong;
  const options = useEntryOptions(range?.from ?? "", range?.to ?? "", ready);

  const query = useEntries(
    {
      since: range?.from ?? "",
      until: range?.to ?? "",
      q,
      status,
      novelty: noveltyOnly,
      withoutReason,
      supplier: supplier?.value ?? "",
      co: coQuery,
      warehouse: warehouseQuery,
      reasonId,
      sort,
      order,
      page,
      size: PAGE_SIZE,
    },
    ready
  );
  const result = ready ? query.data : undefined;
  const period = range ? formatIsoRange(range) : "";
  const rows = result?.items ?? [];
  const counts = result?.counts;
  const filtered = q !== "" || supplier !== null || coQuery !== "" || warehouseQuery !== "" || reasonId !== "" || status !== "";

  // The selection belongs to the filter it was made under: another filter starts empty.
  const filterKey = JSON.stringify([range, q, supplier?.value, co, warehouse, reasonId, status, noveltyOnly, withoutReason]);
  const [picked, setPicked] = useState<{ key: string; keys: Set<string> }>({ key: "", keys: new Set() });
  const selected = picked.key === filterKey ? picked.keys : new Set<string>();
  const pageKeys = rows.map((row) => row.line_key);
  const allChecked = pageKeys.length > 0 && pageKeys.every((key) => selected.has(key));
  const someChecked = pageKeys.some((key) => selected.has(key));
  const toggle = (lineKey: string) => {
    const next = new Set(selected);
    if (next.has(lineKey)) next.delete(lineKey);
    else next.add(lineKey);
    setPicked({ key: filterKey, keys: next });
  };
  const togglePage = (on: boolean) => {
    const next = new Set(selected);
    for (const key of pageKeys) {
      if (on) next.add(key);
      else next.delete(key);
    }
    setPicked({ key: filterKey, keys: next });
  };
  const clearSelection = () => setPicked({ key: filterKey, keys: new Set() });

  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const chooseStatus = (next: EntryStatus) =>
    reset(() => {
      setStatus((current) => (current === next ? "" : next));
      setNoveltyOnly(false);
      setWithoutReason(false);
    });
  const clear = () =>
    reset(() => {
      setText("");
      setSupplier(null);
      setCo("");
      setWarehouse("");
      setReasonId("");
      setStatus("");
    });
  const changeSort = (field: EntrySort, direction: SortOrder) =>
    reset(() => {
      setSort(field);
      setOrder(direction);
    });
  const sortProps = { sort, order, onSort: changeSort, onReset: () => changeSort("date", "desc") };

  return (
    <div className="space-y-3">
      <FilterPanel
        label="Filtros del análisis de entradas"
        columns="md:grid-cols-3 2xl:grid-cols-6"
        fields={
          <>
            <DateRangePicker
              value={range ?? {}}
              max={today()}
              label="Periodo de las entradas"
              placeholder="Último día cargado"
              onChange={(next) =>
                reset(() => {
                  // Clearing the period goes back to the last loaded day.
                  setChosen(next.from && next.to ? { from: next.from, to: next.to } : null);
                  // The dropdowns list the period's own C.O. and warehouses.
                  setCo("");
                  setWarehouse("");
                })
              }
            />
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
              <Input
                type="search"
                value={text}
                onChange={(event) => reset(() => setText(event.target.value))}
                placeholder="Referencia, documento, OC o factura"
                aria-label="Buscar por referencia, descripción, documento, orden de compra o factura"
                className="pl-9"
              />
            </div>
            <BasePicker
              config={SUPPLIER_FILTER}
              hideLabel
              selected={supplier}
              onSelect={(option) => reset(() => setSupplier(option))}
              onClear={() => reset(() => setSupplier(null))}
            />
            <CoFilter
              options={options.data}
              loading={options.isPending && !tooLong}
              value={co}
              onChange={(next) =>
                reset(() => {
                  setCo(next);
                  // A warehouse belongs to one C.O.: changing it starts the warehouse over.
                  setWarehouse("");
                })
              }
            />
            <WarehouseFilter
              options={options.data}
              loading={options.isPending && !tooLong}
              co={co}
              value={warehouse}
              onChange={(next) => reset(() => setWarehouse(next))}
            />
            <ReasonFilter reasons={reasons.data} value={reasonId} onChange={(next) => reset(() => setReasonId(next))} />
          </>
        }
        chips={
          <div role="group" aria-label="Filtrar por estado de la línea" className="flex flex-wrap gap-2">
            <ToggleChip
              active={noveltyOnly && status === ""}
              onClick={() =>
                reset(() => {
                  setNoveltyOnly((current) => !(current && status === ""));
                  setStatus("");
                  setWithoutReason(false);
                })
              }
              count={counts ? counts.novedad + counts.sin_cotizacion : undefined}
              title="Las líneas con novedad y las que no tienen cotización"
            >
              Solo novedades
            </ToggleChip>
            <ToggleChip
              active={withoutReason}
              onClick={() =>
                reset(() => {
                  setWithoutReason((current) => !current);
                  setNoveltyOnly(false);
                  setStatus("");
                })
              }
              title="Las líneas con novedad que todavía no tienen motivo"
            >
              Novedades sin motivo
            </ToggleChip>
            {(Object.keys(ENTRY_STATUS) as EntryStatus[]).map((key) => (
              <ToggleChip
                key={key}
                active={status === key}
                onClick={() => chooseStatus(key)}
                count={counts?.[key]}
                title={key === "ok" && result ? `Precio dentro de ${formatThreshold(result.threshold)} de su cotización` : undefined}
              >
                {ENTRY_STATUS[key].label}
              </ToggleChip>
            ))}
            {/* The threshold the statuses were computed with: Abastecimiento sets it in «Ajuste de criterios». */}
            {result && (
              <span className="self-center text-xs text-text-secondary">
                Correcta: precio dentro de {formatThreshold(result.threshold)} de su cotización
              </span>
            )}
          </div>
        }
        end={
          filtered && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Limpiar filtros
            </Button>
          )
        }
      />

      {canSetReasons && selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2" role="region" aria-label="Líneas seleccionadas">
          <span className="text-sm tabular-nums">
            {numberFormat.format(selected.size)} {selected.size === 1 ? "línea seleccionada" : "líneas seleccionadas"}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" className="max-md:h-11" onClick={clearSelection}>
              Quitar la selección
            </Button>
            <Button size="sm" className="max-md:h-11" onClick={() => setAssigning([...selected])} disabled={selected.size > MAX_AT_ONCE}>
              <ListChecks aria-hidden="true" /> Asignar motivo
            </Button>
          </div>
          {selected.size > MAX_AT_ONCE && (
            <p className="w-full text-xs text-text-secondary">Se asignan hasta {numberFormat.format(MAX_AT_ONCE)} líneas a la vez.</p>
          )}
        </div>
      )}

      {range && tooLong ? (
        <StatePanel icon={FileX2} title={`El periodo pasa de ${MAX_RANGE_DAYS} días`}>
          {period} son {numberFormat.format(rangeDays(range.from, range.to))} días. Elige un periodo más corto: el análisis lee
          hasta {MAX_RANGE_DAYS} días a la vez.
        </StatePanel>
      ) : !range || query.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las entradas del periodo" />
      ) : query.isError && !result ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron cargar las entradas"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : rows.length === 0 ? (
        filtered || noveltyOnly || withoutReason ? (
          <StatePanel
            icon={FileX2}
            title={
              withoutReason && !filtered
                ? "Todas las novedades del periodo tienen motivo"
                : noveltyOnly && !filtered
                  ? "Ninguna línea con novedad en el periodo"
                  : "Ninguna entrada coincide con los filtros"
            }
            action={
              filtered ? (
                <Button variant="outline" onClick={clear}>
                  Limpiar filtros
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() =>
                    reset(() => {
                      setNoveltyOnly(false);
                      setWithoutReason(false);
                    })
                  }
                >
                  Ver todas las líneas
                </Button>
              )
            }
          >
            {period}. Prueba con otro periodo o quita algún filtro.
          </StatePanel>
        ) : (
          <StatePanel icon={FileX2} title="No hay entradas de compra en el periodo">
            {period}. El DWH publica las entradas de lunes a sábado hacia las 6:00 con lo movido hasta la noche anterior.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", query.isPlaceholderData && "opacity-60")}>
          {/* Phones: one card per line, the reason at hand. */}
          <ul className="space-y-2 md:hidden" aria-label="Entradas de compra">
            {rows.map((row) => (
              <EntryCard
                key={row.line_key}
                row={row}
                reasons={reasons.data}
                canSetReasons={canSetReasons}
                checked={selected.has(row.line_key)}
                onToggle={() => toggle(row.line_key)}
              />
            ))}
          </ul>

          {/* From md up, a fixed-layout table: each cell groups its data, so the row fits without scrolling sideways. */}
          <div className="relative hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full min-w-[50rem] table-fixed text-left text-sm">
              <caption className="sr-only">Entradas de compra contra la cotización vigente, {period}</caption>
              <colgroup>
                {canSetReasons && <col style={{ width: "2.5rem" }} />}
                <col style={{ width: "12%" }} />
                <col />
                <col style={{ width: "16%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "16%" }} />
              </colgroup>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  {canSetReasons && (
                    <th scope="col" className="py-1.5 pl-3 pr-0 align-middle">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        ref={(element) => {
                          if (element) element.indeterminate = someChecked && !allChecked;
                        }}
                        onChange={(event) => togglePage(event.target.checked)}
                        aria-label="Seleccionar las líneas de esta página"
                        className="size-4 accent-[var(--primary)]"
                      />
                    </th>
                  )}
                  <SortHeader label="Entrada" fields={[["date", "Fecha"]]} {...sortProps} />
                  <SortHeader
                    label="Producto"
                    fields={[
                      ["sku", "Referencia"],
                      ["supplier", "Proveedor"],
                    ]}
                    {...sortProps}
                  />
                  <SortHeader label="Precio de compra" {...sortProps} />
                  <SortHeader
                    label="Cotización"
                    title="Neta: lo que debió costar la entrada, la cotización vigente menos su Tasa 1"
                    {...sortProps}
                  />
                  <SortHeader
                    label="Diferencia"
                    fields={[
                      ["difference", "En pesos"],
                      ["difference_pct", "En %"],
                      ["amount", "Total por la cantidad"],
                    ]}
                    {...sortProps}
                  />
                  <SortHeader label="Estado y motivo" {...sortProps} />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <EntryRow
                    key={row.line_key}
                    row={row}
                    reasons={reasons.data}
                    canSetReasons={canSetReasons}
                    checked={selected.has(row.line_key)}
                    onToggle={() => toggle(row.line_key)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 text-xs text-text-secondary">
                {onLatestDay && <p>Último día cargado, {period}. Para ver más días, elige otro periodo.</p>}
                <p className="tabular-nums">
                  {numberFormat.format(result.total)} {result.total === 1 ? "línea" : "líneas"} · {numberFormat.format(result.counts.with_reason)} con
                  motivo
                  {result.fetched_at && <> · DWH leído el {timeFormat.format(new Date(result.fetched_at))}</>}
                </p>
                {!result.previous_from_warehouse && (
                  <p>
                    Las compras anteriores salen de este periodo: las primeras compras de cada referencia pueden quedar sin precio anterior.
                  </p>
                )}
              </div>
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

      <EntryReasonsDialog lineKeys={assigning} reasons={reasons.data} onClose={() => setAssigning(null)} onDone={clearSelection} />
    </div>
  );
}

/** The line's status, what the platform keeps of it, and its one reason. */
function StatusReason({ row, reasons, canSetReasons }: { row: Entry; reasons: CostReason[] | undefined; canSetReasons: boolean }) {
  const look = ENTRY_STATUS[row.status];
  const novelty = row.novelty;
  const save = useSetEntryReason();
  return (
    <div className="min-w-0 space-y-1">
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Badge tone={look.tone}>{look.label}</Badge>
        {novelty && (
          <span className="text-xs text-text-secondary" title={NOVELTY_STATUS[novelty.status].help}>
            {novelty.status_label}
          </span>
        )}
      </span>
      {canSetReasons ? (
        <ReasonPicker
          reasons={reasons}
          value={novelty?.reason_id ?? null}
          valueName={novelty?.reason_name}
          saving={save.isPending}
          label={`Motivo de ${row.document ?? "la entrada"}, referencia ${row.sku}`}
          onChange={(reasonId) =>
            save.mutate(
              { lineKey: row.line_key, reasonId },
              { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) }
            )
          }
        />
      ) : (
        <span className={cn("block truncate text-xs", !novelty?.reason_name && "text-text-secondary")} title={novelty?.reason_name ?? undefined}>
          {novelty?.reason_name ?? "Sin motivo"}
        </span>
      )}
    </div>
  );
}

interface RowProps {
  row: Entry;
  reasons: CostReason[] | undefined;
  canSetReasons: boolean;
  checked: boolean;
  onToggle: () => void;
}

const lineLabel = (row: Entry) => `${row.document ?? "la entrada"}, referencia ${row.sku}`;

function EntryRow({ row, reasons, canSetReasons, checked, onToggle }: RowProps) {
  return (
    <tr className={cn("hover:bg-primary-subtle", checked && "bg-primary-subtle")}>
      {canSetReasons && (
        <td className="py-2 pl-3 pr-0 align-top">
          <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Seleccionar ${lineLabel(row)}`} className="mt-0.5 size-4 accent-[var(--primary)]" />
        </td>
      )}
      <td className={td}>
        <EntryCell line={row} />
      </td>
      <td className={td}>
        <ProductCell line={row} />
      </td>
      <td className={td}>
        <PurchaseCell line={row} />
      </td>
      <td className={td}>
        <QuotationCell line={row} />
      </td>
      <td className={td}>
        <DifferenceCell line={row} />
      </td>
      <td className={td}>
        <StatusReason row={row} reasons={reasons} canSetReasons={canSetReasons} />
      </td>
    </tr>
  );
}

function EntryCard({ row, reasons, canSetReasons, checked, onToggle }: RowProps) {
  return (
    <li className="space-y-3 rounded-lg border border-border bg-surface p-3 text-sm">
      <div className={cn("grid gap-3", canSetReasons ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[1fr_auto]")}>
        {canSetReasons && (
          <label className="-ml-3 -mt-3 flex size-11 items-center justify-center">
            <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Seleccionar ${lineLabel(row)}`} className="size-4 accent-[var(--primary)]" />
          </label>
        )}
        <ProductCell line={row} />
        <div className="text-right">
          <EntryCell line={row} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <PurchaseCell line={row} />
        <div className="space-y-2">
          <QuotationCell line={row} />
          <DifferenceCell line={row} />
        </div>
      </div>
      <StatusReason row={row} reasons={reasons} canSetReasons={canSetReasons} />
    </li>
  );
}
