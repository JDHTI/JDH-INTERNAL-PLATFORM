"use client";

import { useState } from "react";
import { AlertTriangle, ChevronsDownUp, CloudOff, Columns3, FileX2, Info, Lock, RefreshCw } from "lucide-react";

import { CustomersTile, MarginTile, SalesAgainstBudget } from "@/features/commercial-budget/components/budget-kpis";
import { defaultPeriod, formatMoment, periodLabel } from "@/features/commercial-budget/lib/format";
import { monthPace } from "@/features/commercial-budget/lib/pace";
import type { BudgetPeriod, Period } from "@/features/commercial-budget/types/commercial-budget.types";
import StatePanel from "@/shared/components/state-panel";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Menu, MenuCheckboxItem, MenuItem, MenuSeparator } from "@/shared/components/ui/menu";
import { useStoredPreference } from "@/shared/hooks/use-stored-preference";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { REP_FIELDS, useLevel, useTrackingFields, useTrackingPeriods, useTrackingPermissions, useTrackingSummary } from "../hooks/use-sales-tracking";
import { DEFAULT_LEVELS, useTrackingView, type TrackingView } from "../hooks/use-tracking-view";
import { knownOnly } from "../lib/fields";
import { DEFAULT_COLUMNS, MEASURES, PHONE_COLUMNS, apiSort, findGaps, type MeasureKey, type TrackingSort } from "../lib/measures";
import type { TrackingField } from "../types/sales-tracking.types";
import FilterBar from "./filter-bar";
import LevelPicker from "./level-picker";
import { TrackingList, TrackingTable, type TrackingTableProps } from "./tracking-table";

const list = new Intl.ListFormat("es-CO", { type: "conjunction" });

const COLUMNS_KEY = "sales-tracking:columns";
/** The columns kept in this browser, in the table's order; nothing valid falls back to the default. */
function parseColumns(stored: unknown): MeasureKey[] | null {
  if (!Array.isArray(stored)) return null;
  const found = MEASURES.filter((item) => stored.includes(item.key)).map((item) => item.key);
  return found.length > 0 ? found : null;
}

/** Permissions first, so a person with no reps reads why instead of a screen of 403s. */
export default function TrackingScreen() {
  const permissions = useTrackingPermissions();
  const allowed = permissions.data?.can_read === true && permissions.data.scope !== "none";
  const periods = useTrackingPeriods(allowed);
  const fields = useTrackingFields(allowed);

  const failed = [permissions, periods, fields].find((query) => query.isError);
  if (failed) {
    return (
      <StatePanel
        icon={CloudOff}
        tone="danger"
        title="No se pudo abrir el seguimiento de ventas"
        action={
          <Button variant="outline" onClick={() => failed.refetch()}>
            <RefreshCw aria-hidden="true" /> Reintentar
          </Button>
        }
      >
        {errorMessage(failed.error)}
      </StatePanel>
    );
  }
  if (permissions.data && !allowed) {
    return (
      <StatePanel icon={Lock} title="No tienes vendedores para consultar">
        {permissions.data.can_read
          ? "Tu usuario no está asociado a un vendedor, un equipo ni una dirección comercial. Pídele a TI que lo asocie."
          : "Pide al líder de tu área o a TI que le den a tu rol el permiso «Seguimiento de ventas»."}
      </StatePanel>
    );
  }
  if (!periods.data || !fields.data) {
    return <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el seguimiento de ventas" />;
  }
  return <Months periods={periods.data} fields={fields.data} />;
}

function Months({ periods, fields }: { periods: BudgetPeriod[]; fields: TrackingField[] }) {
  const [asked, change] = useTrackingView();
  const view = { ...asked, ...knownOnly(fields, asked.levels, asked.filters, DEFAULT_LEVELS) };
  const month = periods.find((item) => item.period === view.period) ?? periods.find((item) => item.period === defaultPeriod(periods));
  if (!month) {
    return (
      <StatePanel icon={FileX2} title="Aún no hay meses para consultar">
        Aparecen cuando Presupuesto comercial tiene su primer mes.
      </StatePanel>
    );
  }
  return <MonthView periods={periods} month={month} fields={fields} view={view} onChange={change} />;
}

function MonthView({
  periods,
  month,
  fields,
  view,
  onChange,
}: {
  periods: BudgetPeriod[];
  month: BudgetPeriod;
  fields: TrackingField[];
  view: TrackingView;
  onChange: (patch: Partial<TrackingView>) => void;
}) {
  const { levels, filters, sort, descending } = view;
  const summary = useTrackingSummary(month.period, filters);
  const query = { period: month.period, levels, filters, sort: apiSort(sort), descending };
  const root = useLevel(query, []);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [columns, setColumns] = useStoredPreference(COLUMNS_KEY, DEFAULT_COLUMNS, parseColumns);

  const first = root.data?.pages[0];
  // The month of the rows on screen: the previous one while the next loads.
  const shown = first?.period ?? month.period;
  // Both answers bring the notices; while a month loads, the previous month's do not count.
  const answers = [summary.isPlaceholderData ? undefined : summary.data, root.isPlaceholderData ? undefined : first];
  const missing = answers.find((answer) => answer)?.missing_months ?? [];
  const comparisonsToday = answers.some((answer) => answer?.comparisons_today);
  const labels = new Map(fields.map((field) => [field.key, field.label]));
  const nameOf = (key: string) => labels.get(key) ?? key;
  const filtered = Object.values(filters).some((values) => values.length > 0);
  const empty = first?.items.length === 0;

  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const changeSort = (next: TrackingSort, down: boolean) => onChange({ sort: next, descending: down });
  const tree: TrackingTableProps = {
    query,
    root,
    levelNames: levels.map(nameOf),
    context: { days: monthPace(shown)?.elapsed ?? 0, gaps: findGaps(shown, first?.missing_months ?? []) },
    open,
    onToggle: toggle,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Dropdown
          className="w-full sm:w-72"
          value={month.period}
          onValueChange={(period) => onChange({ period })}
          options={periods.map((item) => ({
            value: item.period,
            label: `${periodLabel(item.period)} · ${item.is_current ? "En curso" : item.status_label}`,
          }))}
          aria-label="Mes"
        />
        <MonthStatus month={month} loadedAt={summary.isPlaceholderData ? null : (summary.data?.sales_loaded_at ?? null)} />
      </div>

      <Notices missing={missing} comparisonsToday={comparisonsToday} />

      {summary.isPending ? (
        <div className="h-44 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el avance contra el presupuesto" />
      ) : summary.isError ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudo cargar el avance contra el presupuesto"
          action={
            <Button variant="outline" onClick={() => summary.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(summary.error)}
        </StatePanel>
      ) : (
        <section aria-label="Avance contra el presupuesto" className={cn("@container space-y-2 transition-opacity duration-150", summary.isPlaceholderData && "opacity-60")}>
          <div className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-[2fr_1fr_1fr] [&>*:first-child]:@xl:col-span-2 [&>*:first-child]:@5xl:col-span-1">
            <SalesAgainstBudget board={summary.data} />
            <MarginTile board={summary.data} />
            <CustomersTile board={summary.data} />
          </div>
          <BudgetScopeNote fields={Object.keys(filters).filter((field) => filters[field].length > 0 && !REP_FIELDS.includes(field)).map(nameOf)} />
        </section>
      )}

      <section aria-label="Ventas del mes" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <LevelPicker fields={fields} levels={levels} onChange={(next) => onChange({ levels: next })} />
          <div className="flex items-center gap-2 max-md:w-full">
            <PhoneOrder sort={sort} descending={descending} onSort={changeSort} />
            <Button variant="ghost" onClick={() => setOpen(new Set())} disabled={open.size === 0} className="max-md:h-11">
              <ChevronsDownUp aria-hidden="true" /> Colapsar todo
            </Button>
            <ColumnsMenu columns={columns} onChange={setColumns} />
          </div>
        </div>
        <FilterBar period={month.period} fields={fields} filters={filters} onChange={(next) => onChange({ filters: next })} />

        {empty ? (
          <StatePanel
            icon={FileX2}
            title={filtered ? "Ninguna venta con estos filtros" : "Este mes aún no tiene ventas"}
            action={
              filtered && (
                <Button variant="outline" onClick={() => onChange({ filters: {} })}>
                  Limpiar filtros
                </Button>
              )
            }
          >
            {filtered ? "Quita algún filtro o cambia sus valores." : "Las ventas se copian del DWH una vez al día."}
          </StatePanel>
        ) : (
          <>
            <TrackingTable {...tree} columns={MEASURES.filter((item) => columns.includes(item.key))} sort={sort} descending={descending} onSort={changeSort} />
            <TrackingList {...tree} />
          </>
        )}
      </section>
    </div>
  );
}

/** Closed and frozen, or how fresh an open month is. */
function MonthStatus({ month, loadedAt }: { month: BudgetPeriod; loadedAt: string | null }) {
  if (month.status === "cerrado") {
    return (
      <p className="flex items-center gap-1.5 text-[13px] text-text-secondary">
        <Lock className="size-4 shrink-0" aria-hidden="true" />
        Cerrado{month.closed_at ? ` el ${formatMoment(month.closed_at)}` : ""}: sus ventas y la asignación de clientes ya no cambian.
      </p>
    );
  }
  if (!loadedAt) return null;
  return <p className="text-[13px] text-text-secondary">Abierto · Ventas copiadas del DWH el {formatMoment(loadedAt)}</p>;
}

function Notices({ missing, comparisonsToday }: { missing: Period[]; comparisonsToday: boolean }) {
  return (
    <>
      {missing.length > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-surface px-3 py-2 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            Falta copiar el detalle de las ventas de {list.format(missing.map((item) => periodLabel(item).toLowerCase()))}. Las cifras que lo necesitan salen con «—»: no son cero, faltan. Se copian en la tarea diaria.
          </span>
        </p>
      )}
      {comparisonsToday && (
        <p role="note" className="flex items-start gap-2 rounded-md bg-canvas-subtle px-3 py-2 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
          <span>
            Este mes se cerró antes de que existiera esta pantalla. El año anterior y el promedio usan el vendedor que cada cliente tiene hoy, y pueden diferir un poco del presupuesto.
          </span>
        </p>
      )}
    </>
  );
}

/** The budget is by rep: with any other filter the cards still show the reps' whole month. */
function BudgetScopeNote({ fields }: { fields: string[] }) {
  if (fields.length === 0) return null;
  return (
    <p role="note" className="text-[13px] text-text-secondary">
      Estas tarjetas no cambian con {fields.length === 1 ? "el filtro" : "los filtros"} de {list.format(fields)}: el presupuesto es por vendedor y no se reparte.
    </p>
  );
}

function ColumnsMenu({ columns, onChange }: { columns: MeasureKey[]; onChange: (columns: MeasureKey[]) => void }) {
  return (
    <div className="max-md:hidden">
      <Menu
        align="end"
        trigger={
          <>
            <Columns3 aria-hidden="true" /> Columnas
          </>
        }
        triggerClassName={buttonVariants({ variant: "outline" })}
      >
        {MEASURES.map((item) => {
          const on = columns.includes(item.key);
          return (
            <MenuCheckboxItem
              key={item.key}
              checked={on}
              // A table with no figures says nothing: the last one stays.
              disabled={on && columns.length === 1}
              onCheckedChange={(next) => onChange(MEASURES.map((other) => other.key).filter((key) => (key === item.key ? next : columns.includes(key))))}
            >
              {item.name}
            </MenuCheckboxItem>
          );
        })}
        <MenuSeparator />
        <MenuItem onClick={() => onChange(DEFAULT_COLUMNS)}>Volver a las de inicio</MenuItem>
      </Menu>
    </div>
  );
}

/** The cards have no headers to sort from. A link sorted by another column adds its own option. */
function PhoneOrder({ sort, descending, onSort }: { sort: TrackingSort; descending: boolean; onSort: (sort: TrackingSort, descending: boolean) => void }) {
  const value = `${sort}.${descending ? "desc" : "asc"}`;
  const nameOf = (key: string) => (key === "label" ? "nombre" : (MEASURES.find((item) => item.key === key)?.name.toLowerCase() ?? key));
  const option = (key: string, down: boolean) => ({
    value: `${key}.${down ? "desc" : "asc"}`,
    label: `Orden: ${nameOf(key)}, ${key === "label" ? (down ? "Z a A" : "A a Z") : down ? "mayor a menor" : "menor a mayor"}`,
  });
  const options = [...PHONE_COLUMNS, "label"].flatMap((key) => [option(key, key !== "label"), option(key, key === "label")]);
  if (!options.some((item) => item.value === value)) options.push(option(sort, descending));
  return (
    <Dropdown
      className="min-w-0 flex-1 md:hidden"
      options={options}
      value={value}
      onValueChange={(next) => {
        const [key, order] = next.split(".");
        onSort(key as TrackingSort, order === "desc");
      }}
      aria-label="Orden de las filas"
    />
  );
}
