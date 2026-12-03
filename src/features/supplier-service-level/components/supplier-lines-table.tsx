"use client";

import { NotebookPen, PencilLine } from "lucide-react";
import { toast } from "sonner";

import ReasonPicker, { type PickerReason } from "@/shared/components/reason-picker";
import SortHeader, { td, th, type SortOrder } from "@/shared/components/sort-header";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { useSetLinesReason } from "../hooks/use-supplier-service-level";
import { DATE_SOURCE, LINE_STATUS, entryRange, formatCop, formatDay, formatNumber } from "../lib/format";
import type { LineSort, ReasonKind, SupplierLine } from "../types/supplier-service-level.types";

export type KindReasons = (PickerReason & { kind: ReasonKind })[] | undefined;

const secondary = "block truncate text-xs text-text-secondary";

/** A neutral chip, as in the other Abastecimiento tables. */
function Tag({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className="inline-flex max-w-full items-center truncate rounded-sm bg-canvas-subtle px-1.5 py-0.5 text-[11px] font-medium text-text-primary">
      {children}
    </span>
  );
}

export interface LineSelection {
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  toggle: (lineKey: string) => void;
  togglePage: (on: boolean) => void;
}

/**
 * The purchase order lines with their delivery, in the quoter's compact
 * grammar: each cell groups what belongs together (the order, the item, the
 * dates, the quantities, the compliance, the two reasons, the observation).
 * Whoever manages gives reasons from the row, writes the observation and
 * corrects the original order; a reason is only offered where the API says it
 * applies (late for delay, quantity pending for shortage).
 */
export default function SupplierLinesTable({
  rows,
  reasons,
  canManage,
  caption,
  selection,
  sort,
  onNote,
  onOriginal,
}: {
  rows: SupplierLine[];
  reasons: KindReasons;
  canManage: boolean;
  caption: string;
  selection?: LineSelection;
  sort?: { sort: LineSort; order: SortOrder; onSort: (field: LineSort, order: SortOrder) => void; onReset: () => void };
  onNote: (line: SupplierLine) => void;
  onOriginal: (line: SupplierLine) => void;
}) {
  const header = (label: string, fields: [LineSort, string][] = [], className?: string, title?: string) =>
    sort ? (
      <SortHeader label={label} fields={fields} className={className} title={title} {...sort} />
    ) : (
      <th scope="col" className={cn(th, className)} title={title}>
        {label}
      </th>
    );
  const delayReasons = reasons?.filter((reason) => reason.kind === "incumplimiento");
  const shortageReasons = reasons?.filter((reason) => reason.kind === "faltante");

  return (
    <div className="relative overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[66rem] table-fixed text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          {selection && <col style={{ width: "2.5rem" }} />}
          <col style={{ width: "14%" }} />
          <col />
          <col style={{ width: "15%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "17%" }} />
          <col style={{ width: "12%" }} />
        </colgroup>
        <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
          <tr>
            {selection && (
              <th scope="col" className="py-1.5 pl-3 pr-0 align-middle">
                <input
                  type="checkbox"
                  checked={selection.allChecked}
                  ref={(element) => {
                    if (element) element.indeterminate = selection.someChecked && !selection.allChecked;
                  }}
                  onChange={(event) => selection.togglePage(event.target.checked)}
                  aria-label="Seleccionar las líneas de esta página"
                  className="size-4 accent-[var(--primary)]"
                />
              </th>
            )}
            {header("Orden", [
              ["document", "Nro orden"],
              ["co", "C.O."],
              ["supplier", "Proveedor"],
              ["reference", "Docto. referencia"],
            ])}
            {header("Ítem", [["sku", "Referencia"]])}
            {header("Fechas", [
              ["fulfilled", "Cumplido"],
              ["order_date", "Fecha orden"],
              ["effective_date", "Fecha orden original"],
              ["entry_date", "Fecha entrega real"],
            ])}
            {header("Cantidad", [["qty_pending", "Pendiente"]], "text-right", "Ordenada, entrada al inventario y pendiente")}
            {header(
              "Valor",
              [
                ["value_pending", "Pendiente"],
                ["value", "Ordenado"],
              ],
              "text-right"
            )}
            {header("Cumplimiento y motivos", [["days_late", "Días de atraso"]])}
            {header("Observaciones")}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => {
            const checked = selection?.selected.has(row.line_key) ?? false;
            return (
              <tr key={row.line_key} className={cn("hover:bg-primary-subtle", checked && "bg-primary-subtle")}>
                {selection && (
                  <td className="py-2 pl-3 pr-0 align-top">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => selection.toggle(row.line_key)}
                      aria-label={`Seleccionar ${row.document}, referencia ${row.sku}`}
                      className="mt-0.5 size-4 accent-[var(--primary)]"
                    />
                  </td>
                )}
                <td className={td}>
                  <OrderCell row={row} canManage={canManage} onOriginal={() => onOriginal(row)} />
                </td>
                <td className={td}>
                  <span className="block truncate" title={row.description ?? undefined}>
                    <span className="font-mono text-xs">{row.sku}</span> {row.description}
                  </span>
                  {row.warehouse && <span className={secondary}>Bodega {row.warehouse}</span>}
                </td>
                <td className={td}>
                  <DatesCell row={row} />
                </td>
                <td className={cn(td, "text-right tabular-nums")}>
                  <span className="block" title="Cantidad ordenada">
                    {formatNumber(row.qty_ordered)}
                  </span>
                  <span className="block text-xs text-text-secondary" title="Cantidad entrada al inventario">
                    Entr. {formatNumber(row.qty_received)}
                  </span>
                  <span className={cn("block text-xs", row.is_pending ? "font-semibold" : "text-text-secondary")} title="Cantidad pendiente">
                    Pend. {formatNumber(row.qty_pending)}
                  </span>
                </td>
                <td className={cn(td, "text-right tabular-nums")}>
                  <span className="block" title="Valor ordenado">
                    {formatCop(row.value_ordered)}
                  </span>
                  <span className={cn("block text-xs", row.is_pending ? "font-semibold" : "text-text-secondary")} title="Valor pendiente">
                    Pend. {formatCop(row.value_pending)}
                  </span>
                </td>
                <td className={td}>
                  <ComplianceCell row={row} canManage={canManage} delayReasons={delayReasons} shortageReasons={shortageReasons} />
                </td>
                <td className={td}>
                  <div className="flex items-start gap-1">
                    <span className={cn("line-clamp-3 min-w-0 flex-1 text-xs", !row.note && "text-text-secondary")} title={row.note ?? undefined}>
                      {row.note ?? "Sin observación"}
                    </span>
                    {canManage && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="size-7 shrink-0 max-md:size-11"
                        onClick={() => onNote(row)}
                        aria-label={`Observación de ${row.document}, referencia ${row.sku}`}
                        title={row.note ? "Editar la observación" : "Agregar una observación"}
                      >
                        <NotebookPen className="size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function OrderCell({ row, canManage, onOriginal }: { row: SupplierLine; canManage: boolean; onOriginal: () => void }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <span className="flex items-center gap-1">
        <span className="truncate font-medium">{row.document}</span>
        <Tag title="Centro de operación">{row.co}</Tag>
      </span>
      <span className={secondary} title={row.supplier_label ?? undefined}>
        {row.supplier_label ?? row.supplier_name ?? row.supplier_nit ?? "Sin proveedor"}
      </span>
      <span className={secondary} title="Docto. referencia de la orden en SIESA">
        Ref. {row.reference ?? "—"}
      </span>
      {canManage && (
        <button
          type="button"
          onClick={onOriginal}
          className="inline-flex items-center gap-1 rounded-sm text-xs text-text-secondary underline-offset-2 hover:text-text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
        >
          <PencilLine className="size-3" aria-hidden="true" /> Corregir orden original
        </button>
      )}
    </div>
  );
}

function DatesCell({ row }: { row: SupplierLine }) {
  const source = row.date_source === "pedido" ? null : DATE_SOURCE[row.date_source];
  const entries = entryRange(row.first_entry_on, row.last_entry_on, formatDay);
  return (
    <dl className="space-y-0.5 text-xs tabular-nums">
      <div className="flex gap-1">
        <dt className="text-text-secondary">Orden</dt>
        <dd>{formatDay(row.order_date)}</dd>
      </div>
      <div className="flex flex-wrap items-center gap-1" title={[source?.help, row.original_document && `Orden original: ${row.original_document}`].filter(Boolean).join(" ") || undefined}>
        <dt className="text-text-secondary">Original</dt>
        <dd className="font-medium">{formatDay(row.effective_date)}</dd>
        {source && (
          <dd>
            <Badge tone={source.tone}>{source.label}</Badge>
          </dd>
        )}
      </div>
      <div className="flex gap-1" title={row.entry_documents ? `Entradas: ${row.entry_documents}` : undefined}>
        <dt className="text-text-secondary">Entrega</dt>
        <dd>{entries}</dd>
      </div>
      <div className="flex gap-1">
        <dt className="text-text-secondary">Cumplido</dt>
        <dd>{formatDay(row.fulfilled_on)}</dd>
      </div>
    </dl>
  );
}

function ComplianceCell({
  row,
  canManage,
  delayReasons,
  shortageReasons,
}: {
  row: SupplierLine;
  canManage: boolean;
  delayReasons: KindReasons;
  shortageReasons: KindReasons;
}) {
  const look = LINE_STATUS[row.status];
  const detail = [
    row.deadline && `Fecha límite ${formatDay(row.deadline)}`,
    row.lead_days !== null && `${row.lead_days} días de entrega`,
    row.delivery_type && `entrega ${row.delivery_type.toLowerCase()}`,
    row.days_late !== null && row.days_late > 0 && `${row.days_late} ${row.days_late === 1 ? "día" : "días"} tarde`,
  ]
    .filter(Boolean)
    .join(" · ");
  const pending = (toNumber(row.qty_pending) ?? 0) > 0;
  return (
    <div className="min-w-0 space-y-1.5">
      <span className="flex flex-wrap items-center gap-1.5" title={[look.help, detail].filter(Boolean).join(" ")}>
        <Badge tone={look.tone}>{look.label}</Badge>
        {row.days_late !== null && row.days_late > 0 && (
          <span className="text-xs tabular-nums text-text-secondary">
            {row.days_late} {row.days_late === 1 ? "día" : "días"}
          </span>
        )}
      </span>
      {(row.status === "incumplida" || row.delay_reason) && (
        <LineReason row={row} kind="incumplimiento" reasons={delayReasons} current={row.delay_reason} canManage={canManage && row.status === "incumplida"} />
      )}
      {(pending || row.shortage_reason) && (
        <LineReason row={row} kind="faltante" reasons={shortageReasons} current={row.shortage_reason} canManage={canManage && pending} />
      )}
    </div>
  );
}

function LineReason({
  row,
  kind,
  reasons,
  current,
  canManage,
}: {
  row: SupplierLine;
  kind: ReasonKind;
  reasons: KindReasons;
  current: SupplierLine["delay_reason"];
  canManage: boolean;
}) {
  const save = useSetLinesReason();
  const title = kind === "incumplimiento" ? "Incumplimiento" : "Faltante";
  return (
    <div className="space-y-0.5">
      <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-text-secondary">{title}</span>
      {canManage ? (
        <ReasonPicker
          reasons={reasons}
          value={current?.id ?? null}
          valueName={current?.name}
          saving={save.isPending}
          label={`Motivo de ${kind} de ${row.document}, referencia ${row.sku}`}
          onChange={(reasonId) =>
            save.mutate(
              { kind, lineKeys: [row.line_key], reasonId },
              { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) }
            )
          }
        />
      ) : (
        <span className={cn("block truncate text-xs", !current && "text-text-secondary")} title={current?.name}>
          {current?.name ?? "Sin motivo"}
        </span>
      )}
      {current && <span className={secondary}>{current.responsible}</span>}
    </div>
  );
}
