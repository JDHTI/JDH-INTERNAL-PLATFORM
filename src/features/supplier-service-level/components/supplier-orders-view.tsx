"use client";

import { useId, useMemo, useState } from "react";
import { CloudOff, FileX2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import SortHeader, { td, th, type SortOrder } from "@/shared/components/sort-header";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker, formatIsoRange } from "@/shared/components/ui/date-range-picker";
import { Dialog } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useSetOrdersReason, useSupplierLines, useSupplierOrders, useSupplierReasons } from "../hooks/use-supplier-service-level";
import { entryRange, formatCop, formatDay, formatWhen } from "../lib/format";
import type { OrderSort, SupplierLevelPermissions, SupplierLine, SupplierOrder } from "../types/supplier-service-level.types";
import { NoteDialog, OriginalOrderDialog } from "./line-dialogs";
import SupplierLinesTable, { type KindReasons } from "./supplier-lines-table";

const PAGE_SIZE = 50;
const MAX_AT_ONCE = 200;
const count = new Intl.NumberFormat("es-CO");
const orderKey = (order: { co: string; document: string }) => `${order.co}|${order.document}`;

type ReasonOptions = { value: string; label: string }[];

/** The filterable list of delay reasons, named for screen readers by a hidden label. */
function ReasonSelect({ label, value, options, onChange, placeholder }: { label: string; value: string; options: ReasonOptions; onChange: (next: string) => void; placeholder: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <SearchableDropdown
        id={id}
        value={value}
        options={options}
        onValueChange={onChange}
        placeholder={placeholder}
        emptyMessage="Ningún motivo con ese texto."
        clearLabel="Quitar el motivo elegido"
      />
    </div>
  );
}

/**
 * The late deliveries by order (C.O. + supplier + order), not by item: one
 * reason of delay goes to every late line of an order at once, or to several
 * marked orders; it also replaces the reason of orders that have one. Orders
 * with late lines still without a reason are highlighted, and «Trabajar solo
 * lo que no tiene motivo» narrows to them.
 */
export default function SupplierOrdersView({ permissions }: { permissions: SupplierLevelPermissions }) {
  const canManage = permissions.can_manage_novelties;
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [withoutReason, setWithoutReason] = useState(false);
  const [co, setCo] = useState("");
  const [supplier, setSupplier] = useState("");
  const [documentText, setDocumentText] = useState("");
  const [sort, setSort] = useState<OrderSort>("late_lines");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<SupplierOrder | null>(null);
  const [bulkReason, setBulkReason] = useState("");

  const coQuery = useDebouncedValue(co.trim());
  const supplierQuery = useDebouncedValue(supplier.trim());
  const documentQuery = useDebouncedValue(documentText.trim());
  const params = {
    since: range?.from ?? "",
    until: range?.to ?? "",
    co: coQuery,
    supplier: supplierQuery,
    document: documentQuery,
    without_reason: withoutReason,
    sort,
    order,
    page,
    size: PAGE_SIZE,
  };
  const query = useSupplierOrders(params);
  const reasons = useSupplierReasons();
  const assign = useSetOrdersReason();
  const result = query.data;
  const rows = result?.items ?? [];
  const period = result ? formatIsoRange({ from: result.since, to: result.until }) : "";
  const delayOptions: ReasonOptions = useMemo(
    () =>
      (reasons.data ?? [])
        .filter((reason) => reason.kind === "incumplimiento" && reason.is_active)
        .map((reason) => ({ value: reason.id, label: `${reason.name} · ${reason.responsible}` })),
    [reasons.data]
  );

  // The selection belongs to the filter it was made under: another filter starts empty.
  const filterKey = JSON.stringify({ ...params, sort: "", order: "", page: 0 });
  const [picked, setPicked] = useState<{ key: string; keys: Set<string> }>({ key: "", keys: new Set() });
  const selected = picked.key === filterKey ? picked.keys : new Set<string>();
  const pageKeys = rows.map(orderKey);
  const allChecked = pageKeys.length > 0 && pageKeys.every((key) => selected.has(key));
  const someChecked = pageKeys.some((key) => selected.has(key));
  const toggle = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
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

  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const changeSort = (field: OrderSort, direction: SortOrder) => {
    setSort(field);
    setOrder(direction);
    setPage(1);
  };
  const sortProps = { sort, order, onSort: changeSort, onReset: () => changeSort("late_lines", "desc") };

  const apply = (orders: { co: string; document: string }[], reasonId: string | null, onDone?: () => void) =>
    assign.mutate(
      { orders, reasonId },
      {
        onSuccess: (done) => {
          toast.success(
            `Motivo ${reasonId ? "asignado a" : "quitado de"} ${count.format(done.updated)} ${done.updated === 1 ? "línea incumplida" : "líneas incumplidas"} de ${count.format(orders.length)} ${orders.length === 1 ? "orden" : "órdenes"}.`
          );
          onDone?.();
        },
        onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
      }
    );
  const applyToSelected = (reasonId: string | null) =>
    apply(
      [...selected].map((key) => {
        const [orderCo, ...rest] = key.split("|");
        return { co: orderCo, document: rest.join("|") };
      }),
      reasonId,
      () => {
        setPicked({ key: filterKey, keys: new Set() });
        setBulkReason("");
      }
    );

  return (
    <div className="space-y-3">
      <section aria-label="Periodo y alcance" className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-3">
        <div className="w-full sm:w-72">
          <DateRangePicker
            value={range ?? (result ? { from: result.since, to: result.until } : {})}
            max={toIso(new Date())}
            label="Fecha de cumplido"
            placeholder="Mes actual"
            onChange={(next) => reset(() => setRange(next.from && next.to ? { from: next.from, to: next.to } : null))}
          />
        </div>
        <label className="flex items-center gap-2 text-sm max-md:min-h-11">
          <input type="checkbox" checked={withoutReason} onChange={(event) => reset(() => setWithoutReason(event.target.checked))} className="size-4 accent-[var(--primary)]" />
          Trabajar solo lo que no tiene motivo
        </label>
        <Button variant="outline" size="sm" className="ml-auto max-md:h-11" onClick={() => query.refetch()} disabled={query.isFetching}>
          <RefreshCw className={cn(query.isFetching && "animate-spin")} aria-hidden="true" /> Actualizar
        </Button>
        {result && (
          <p className="w-full text-sm tabular-nums text-text-secondary" aria-live="polite">
            {count.format(result.kpis.late)} {result.kpis.late === 1 ? "línea incumplida" : "líneas incumplidas"} ·{" "}
            {count.format(result.kpis.late_without_reason)} sin motivo · {count.format(result.total)} {result.total === 1 ? "orden" : "órdenes"} ·{" "}
            {count.format(rows.length)} {rows.length === 1 ? "visible" : "visibles"}
          </p>
        )}
      </section>

      {canManage && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2" role="region" aria-label="Órdenes seleccionadas">
          <span className="text-sm tabular-nums">
            {count.format(selected.size)} {selected.size === 1 ? "orden seleccionada" : "órdenes seleccionadas"}
            {selected.size > MAX_AT_ONCE && <span className="text-text-secondary"> · se asignan hasta {count.format(MAX_AT_ONCE)} a la vez</span>}
          </span>
          <div className="w-72">
            <ReasonSelect
              label="Motivo de incumplimiento para las órdenes seleccionadas"
              value={bulkReason}
              options={delayOptions}
              onChange={setBulkReason}
              placeholder="Motivo para todas"
            />
          </div>
          <Button size="sm" className="max-md:h-11" onClick={() => applyToSelected(bulkReason)} disabled={!bulkReason || assign.isPending || selected.size > MAX_AT_ONCE}>
            Aplicar a las seleccionadas
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="max-md:h-11"
            onClick={() => applyToSelected(null)}
            disabled={assign.isPending || selected.size > MAX_AT_ONCE}
            title="Quita el motivo de todas las líneas incumplidas de las órdenes seleccionadas"
          >
            Quitar el motivo
          </Button>
          <Button variant="ghost" size="sm" className="ml-auto max-md:h-11" onClick={() => setPicked({ key: filterKey, keys: new Set() })}>
            Quitar la selección
          </Button>
        </div>
      )}

      {query.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las órdenes" />
      ) : query.isError && !result ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron cargar las órdenes"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : (
        <div className={cn("space-y-3", query.isPlaceholderData && "opacity-60")}>
          <div className="relative overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-[64rem] text-left text-sm">
              <caption className="sr-only">Órdenes con líneas incumplidas, {period}</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  {canManage && (
                    <th scope="col" rowSpan={2} className="w-10 py-1.5 pl-3 pr-0 align-middle">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        ref={(element) => {
                          if (element) element.indeterminate = someChecked && !allChecked;
                        }}
                        onChange={(event) => togglePage(event.target.checked)}
                        disabled={pageKeys.length === 0}
                        aria-label="Seleccionar las órdenes de esta página"
                        className="size-4 accent-[var(--primary)]"
                      />
                    </th>
                  )}
                  <SortHeader label="C.O." fields={[["co", "C.O."]]} {...sortProps} />
                  <SortHeader label="Proveedor" fields={[["supplier", "Proveedor"]]} {...sortProps} />
                  <SortHeader label="Nro documento" fields={[["document", "Nro documento"]]} {...sortProps} />
                  <SortHeader label="Líneas incumplidas" fields={[["late_lines", "Líneas incumplidas"]]} rowSpan={2} className="text-right" {...sortProps} />
                  <SortHeader
                    label="Valor solicitado"
                    fields={[
                      ["late_value", "De las incumplidas"],
                      ["value", "De toda la orden"],
                    ]}
                    rowSpan={2}
                    className="text-right"
                    {...sortProps}
                  />
                  <SortHeader label="Fecha de la orden" fields={[["order_date", "Fecha de la orden"]]} rowSpan={2} {...sortProps} />
                  <SortHeader label="Fecha entrega real" fields={[["entry_date", "Fecha entrega real"]]} rowSpan={2} {...sortProps} />
                  <th scope="col" rowSpan={2} className={th}>
                    Motivo asignado
                  </th>
                  <th scope="col" rowSpan={2} className={th}>
                    {canManage ? "Asignar motivo" : <span className="sr-only">Acciones</span>}
                  </th>
                </tr>
                <tr className="normal-case tracking-normal">
                  <td className="px-2.5 pb-2">
                    <Input value={co} onChange={(event) => reset(() => setCo(event.target.value))} placeholder="Filtrar" aria-label="Filtrar por C.O." className="h-8" />
                  </td>
                  <td className="px-2.5 pb-2">
                    <Input value={supplier} onChange={(event) => reset(() => setSupplier(event.target.value))} placeholder="NIT" aria-label="Filtrar por NIT del proveedor" className="h-8" />
                  </td>
                  <td className="px-2.5 pb-2">
                    <Input
                      value={documentText}
                      onChange={(event) => reset(() => setDocumentText(event.target.value))}
                      placeholder="Filtrar"
                      aria-label="Filtrar por número de documento"
                      className="h-8"
                    />
                  </td>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 10 : 9} className="px-3 py-8 text-center text-text-secondary">
                      <FileX2 className="mx-auto mb-2 size-6" aria-hidden="true" />
                      {result?.as_of === null
                        ? "Todavía no hay órdenes copiadas del DWH."
                        : withoutReason
                          ? "Todas las órdenes incumplidas del periodo tienen motivo."
                          : `Ninguna orden con líneas incumplidas. ${period}.`}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <OrderRow
                      key={orderKey(row)}
                      row={row}
                      canManage={canManage}
                      options={delayOptions}
                      checked={selected.has(orderKey(row))}
                      onToggle={() => toggle(orderKey(row))}
                      onApply={(reasonId) => apply([{ co: row.co, document: row.document }], reasonId)}
                      applying={assign.isPending}
                      onView={() => setViewing(row)}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs tabular-nums text-text-secondary">
                {period} · por fecha de cumplido
                {result.as_of && <> · Copia del DWH del {formatWhen(result.as_of)}</>}
              </p>
              <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      <OrderLinesDialog
        order={viewing}
        period={result ? { since: result.since, until: result.until } : null}
        reasons={reasons.data}
        canManage={permissions.can_manage}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}

function OrderRow({
  row,
  canManage,
  options,
  checked,
  onToggle,
  onApply,
  applying,
  onView,
}: {
  row: SupplierOrder;
  canManage: boolean;
  options: ReasonOptions;
  checked: boolean;
  onToggle: () => void;
  onApply: (reasonId: string) => void;
  applying: boolean;
  onView: () => void;
}) {
  const [reason, setReason] = useState("");
  const missing = row.late_without_reason > 0;
  const assigned = row.mixed_reasons ? "Varios" : (row.reason?.name ?? "Sin motivo");
  return (
    <tr className={cn("align-top", checked ? "bg-primary-subtle" : missing ? "bg-warning-surface" : "hover:bg-primary-subtle")}>
      {canManage && (
        <td className="py-2 pl-3 pr-0">
          <input
            type="checkbox"
            checked={checked}
            onChange={onToggle}
            aria-label={`Seleccionar la orden ${row.document} del C.O. ${row.co}`}
            className="mt-0.5 size-4 accent-[var(--primary)]"
          />
        </td>
      )}
      <td className={cn(td, "tabular-nums")}>{row.co}</td>
      <td className={cn(td, "max-w-64")}>
        <span className="block truncate" title={row.supplier_label ?? undefined}>
          {row.supplier_label ?? row.supplier_name ?? row.supplier_nit ?? "—"}
        </span>
      </td>
      <td className={cn(td, "whitespace-nowrap font-medium")}>{row.document}</td>
      <td className={cn(td, "text-right tabular-nums")}>
        {count.format(row.late_lines)}
        <span className="block text-xs text-text-secondary">de {count.format(row.lines)}</span>
      </td>
      <td className={cn(td, "text-right tabular-nums")}>
        {formatCop(row.late_value)}
        <span className="block text-xs text-text-secondary" title="Valor de toda la orden">
          de {formatCop(row.value)}
        </span>
      </td>
      <td className={cn(td, "whitespace-nowrap tabular-nums")}>{formatDay(row.effective_date)}</td>
      <td className={cn(td, "whitespace-nowrap tabular-nums")}>{entryRange(row.first_entry_on, row.last_entry_on, formatDay)}</td>
      <td className={cn(td, "max-w-56")}>
        <span className={cn("block truncate", !row.reason && !row.mixed_reasons && "font-medium")} title={row.reason ? `${row.reason.name} · ${row.reason.responsible}` : undefined}>
          {assigned}
        </span>
        {missing && (row.reason || row.mixed_reasons) && (
          <span className="block text-xs text-text-secondary">{count.format(row.late_without_reason)} sin motivo</span>
        )}
      </td>
      <td className={td}>
        <div className="flex flex-wrap items-center gap-1.5">
          {canManage && (
            <>
              <div className="w-56">
                <ReasonSelect label={`Motivo de incumplimiento para la orden ${row.document}`} value={reason} options={options} onChange={setReason} placeholder="Motivo" />
              </div>
              <Button size="sm" className="max-md:h-11" disabled={!reason || applying} onClick={() => onApply(reason)} title="Asigna el motivo a todas las líneas incumplidas de la orden">
                Aplicar a todas
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" className="max-md:h-11" onClick={onView}>
            Ver líneas
          </Button>
        </div>
      </td>
    </tr>
  );
}

/** Every line of one order, with the same table as the item view. */
function OrderLinesDialog({
  order,
  period,
  reasons,
  canManage,
  onClose,
}: {
  order: SupplierOrder | null;
  /** The orders' period: the lines are read in the same one. */
  period: { since: string; until: string } | null;
  reasons: KindReasons;
  canManage: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={order !== null}
      onOpenChange={(next) => !next && onClose()}
      wide
      title={order ? `Líneas de ${order.document}` : "Líneas"}
      description={order ? `C.O. ${order.co} · ${order.supplier_label ?? order.supplier_name ?? order.supplier_nit ?? ""}` : undefined}
    >
      {order && <OrderLines order={order} period={period} reasons={reasons} canManage={canManage} />}
    </Dialog>
  );
}

function OrderLines({
  order,
  period,
  reasons,
  canManage,
}: {
  order: SupplierOrder;
  period: { since: string; until: string } | null;
  reasons: KindReasons;
  canManage: boolean;
}) {
  const [noteLine, setNoteLine] = useState<SupplierLine | null>(null);
  const [originalLine, setOriginalLine] = useState<SupplierLine | null>(null);
  const query = useSupplierLines({
    since: period?.since ?? "",
    until: period?.until ?? "",
    co: order.co,
    supplier: "",
    document: order.document,
    q: "",
    status: "",
    delay_reason: "",
    shortage_reason: "",
    dates_to_review: false,
    sort: "days_late",
    order: "desc",
    page: 1,
    size: 200,
  });
  if (query.isPending) return <div className="h-48 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las líneas de la orden" />;
  if (query.isError)
    return (
      <p role="alert" className="text-sm text-danger">
        {errorMessage(query.error)}
      </p>
    );
  return (
    <div className="max-h-[65vh] overflow-auto">
      <SupplierLinesTable
        rows={query.data.items}
        reasons={reasons}
        canManage={canManage}
        caption={`Líneas de la orden ${order.document}`}
        onNote={setNoteLine}
        onOriginal={setOriginalLine}
      />
      <NoteDialog line={noteLine} onClose={() => setNoteLine(null)} />
      <OriginalOrderDialog line={originalLine} onClose={() => setOriginalLine(null)} />
    </div>
  );
}
