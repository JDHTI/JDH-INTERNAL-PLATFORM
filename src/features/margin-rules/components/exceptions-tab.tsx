"use client";

import { useState } from "react";
import { Filter, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { SearchInput } from "@/shared/components/ui/search-input";
import { errorMessage } from "@/shared/lib/api-client";

import { useDeleteException } from "../hooks/use-margin-rules";
import {
  CHANNEL_LABELS,
  SCOPES,
  SCOPE_LABELS,
  actorName,
  channelLabel,
  fold,
  formatMargin,
  formatMoment,
  recomputeMessage,
  supplierLabel,
} from "../lib/format";
import type { MarginChannel, MarginException } from "../types/margin-rules.types";
import type { ExceptionTarget } from "./exception-dialog";

const ANY = "";
const ALL_CHANNELS = "todos";

/** The narrower rule first, as the engine applies them: SKU, then the supplier's, then the general ones. */
const rank = (item: MarginException) => (item.scope === "sku" ? 0 : item.supplier_code ? 1 : 2) * 10 + SCOPES.indexOf(item.scope);

/** The active exceptions, filterable by supplier or value, type and channel. */
export default function ExceptionsTab({
  exceptions,
  supplierNames,
  canManage,
  onEdit,
}: {
  exceptions: MarginException[];
  supplierNames: Map<string, string | null>;
  canManage: boolean;
  onEdit: (target: ExceptionTarget) => void;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState(ANY);
  const [channel, setChannel] = useState(ANY);
  const [removing, setRemoving] = useState<MarginException | null>(null);
  const remove = useDeleteException();

  const nameOf = (item: MarginException) => (item.supplier_code ? supplierLabel(item.supplier_code, supplierNames.get(item.supplier_code)) : "General");
  const needle = fold(query.trim());
  const shown = exceptions
    .filter((item) => !needle || fold(`${item.supplier_code ?? ""} ${nameOf(item)} ${item.value}`).includes(needle))
    .filter((item) => !scope || item.scope === scope)
    .filter((item) => !channel || (channel === ALL_CHANNELS ? item.channel === null : item.channel === channel))
    .sort((a, b) => rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b), "es") || a.value.localeCompare(b.value, "es"));
  const filtering = Boolean(needle || scope || channel);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Proveedor, referencia, grupo…"
          aria-label="Buscar excepción"
          wrapperClassName="w-full sm:w-64"
        />
        <Dropdown
          aria-label="Tipo"
          className="w-full sm:w-44"
          placeholder="Todos los tipos"
          clearable
          clearLabel="Quitar filtro de tipo"
          options={SCOPES.map((item) => ({ value: item, label: SCOPE_LABELS[item] }))}
          value={scope}
          onValueChange={setScope}
        />
        <Dropdown
          aria-label="Canal"
          className="w-full sm:w-44"
          placeholder="Todos los canales"
          clearable
          clearLabel="Quitar filtro de canal"
          options={[
            ...(Object.keys(CHANNEL_LABELS) as MarginChannel[]).map((item) => ({ value: item, label: CHANNEL_LABELS[item] })),
            { value: ALL_CHANNELS, label: "Todos (los tres)" },
          ]}
          value={channel}
          onValueChange={setChannel}
        />
        {canManage && (
          <Button onClick={() => onEdit("new")} className="ml-auto max-md:h-11">
            <Plus aria-hidden="true" /> Agregar excepción
          </Button>
        )}
      </div>

      {exceptions.length === 0 ? (
        <StatePanel icon={Filter} title="Sin excepciones">
          Todos los productos toman el margen de su proveedor. Una excepción lo cambia para una referencia, un grupo, una subcategoría o
          una categoría.
        </StatePanel>
      ) : shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-text-secondary">Ninguna excepción coincide con los filtros.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <caption className="sr-only">Excepciones de margen activas</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2">Proveedor</th>
                <th scope="col" className="px-3 py-2">Tipo</th>
                <th scope="col" className="px-3 py-2">Valor</th>
                <th scope="col" className="px-3 py-2">Canal</th>
                <th scope="col" className="px-3 py-2 text-right">Margen</th>
                <th scope="col" className="px-3 py-2">Observación</th>
                <th scope="col" className="px-3 py-2">Actualizada</th>
                {canManage && (
                  <th scope="col" className="px-3 py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((item) => {
                const name = nameOf(item);
                const what = `${SCOPE_LABELS[item.scope].toLowerCase()} ${item.value}`;
                return (
                  <tr key={item.id}>
                    <td className="max-w-56 px-3 py-2">
                      <span className="block truncate font-medium" title={name}>{name}</span>
                      {item.supplier_code ? (
                        <span className="block font-mono text-xs text-text-secondary">Código {item.supplier_code}</span>
                      ) : (
                        <span className="block text-xs text-text-secondary">Cualquier proveedor</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">{SCOPE_LABELS[item.scope]}</td>
                    <td className="max-w-56 px-3 py-2">
                      <span className={item.scope === "sku" ? "font-mono text-[13px]" : undefined}>{item.value}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">{channelLabel(item.channel)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums">{formatMargin(item.margin)}</td>
                    <td className="max-w-56 px-3 py-2 text-[13px]">
                      <span className="line-clamp-2" title={item.note ?? undefined}>{item.note || "—"}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px] text-text-secondary">
                      <span className="block tabular-nums">{formatMoment(item.updated_at)}</span>
                      <span className="block max-w-48 truncate">{actorName(item.updated_by)}</span>
                    </td>
                    {canManage && (
                      <td className="whitespace-nowrap px-2 py-1.5 text-right">
                        <Button variant="ghost" size="icon-sm" onClick={() => onEdit(item)} aria-label={`Editar la excepción de ${what}`} className="max-md:size-11">
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => setRemoving(item)} aria-label={`Quitar la excepción de ${what}`} className="max-md:size-11">
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {filtering && shown.length > 0 && (
        <p className="text-xs text-text-secondary">
          {shown.length} de {exceptions.length} excepciones.
        </p>
      )}

      <ConfirmDeleteDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) {
            remove.reset();
            setRemoving(null);
          }
        }}
        title="¿Quitar la excepción?"
        confirmLabel="Quitar excepción"
        isPending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: (report) => {
              toast.success(`Excepción quitada. ${recomputeMessage(report)}`);
              setRemoving(null);
            },
          })
        }
      >
        {removing &&
          `${nameOf(removing)} · ${SCOPE_LABELS[removing.scope]} ${removing.value} · ${channelLabel(removing.channel)} al ${formatMargin(removing.margin)}. Sus productos vuelven a la siguiente regla; queda en el historial.`}
      </ConfirmDeleteDialog>
    </div>
  );
}
