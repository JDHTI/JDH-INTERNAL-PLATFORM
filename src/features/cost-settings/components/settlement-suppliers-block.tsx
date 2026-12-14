"use client";

import { useId, useState } from "react";
import { HandCoins, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import BasePicker, { SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { errorMessage } from "@/shared/lib/api-client";

import { useAddSettlementSupplier, useRemoveSettlementSupplier } from "../hooks/use-cost-settings";
import { formatDay } from "../lib/format";
import type { SettlementSupplier } from "../types/cost-settings.types";

const supplierName = (item: SettlementSupplier) => item.supplier_name || `Proveedor ${item.supplier_code}`;

/**
 * The suppliers whose whole support the order validator recognizes, whether or not the order
 * carries its discount (API #196). Whoever manages adds and removes them; the rest read the list.
 */
export default function SettlementSuppliersBlock({ suppliers, canManage }: { suppliers: SettlementSupplier[]; canManage: boolean }) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SettlementSupplier | null>(null);

  return (
    <section aria-labelledby="cost-settlement-suppliers" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-1">
          <h2 id="cost-settlement-suppliers" className="text-base font-semibold">
            Proveedores que liquidan el apoyo completo
          </h2>
          <p className="max-w-prose text-[13px] text-text-secondary">
            El validador de pedidos reconoce el apoyo completo de estos proveedores, esté o no montado el descuento en el pedido.
            Los demás solo recomponen con el descuento del pedido, hasta el margen óptimo.
          </p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => setAdding(true)} className="max-md:h-11">
            <Plus aria-hidden="true" /> Agregar proveedor
          </Button>
        )}
      </div>

      {suppliers.length === 0 ? (
        <StatePanel icon={HandCoins} title="Ningún proveedor liquida el apoyo completo">
          Todos los apoyos se recomponen con el descuento que trae el pedido, hasta el margen óptimo.
        </StatePanel>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Proveedores que liquidan el apoyo completo</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2">Proveedor</th>
                <th scope="col" className="px-3 py-2">Nota</th>
                <th scope="col" className="px-3 py-2">Agregado</th>
                {canManage && (
                  <th scope="col" className="px-3 py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {suppliers.map((item) => (
                <tr key={item.supplier_code}>
                  <td className="max-w-64 px-3 py-2">
                    <span className="block truncate font-medium" title={supplierName(item)}>{supplierName(item)}</span>
                    <span className="block font-mono text-xs text-text-secondary">Código {item.supplier_code}</span>
                  </td>
                  <td className="max-w-72 px-3 py-2 text-[13px]">
                    <span className="line-clamp-2" title={item.note ?? undefined}>{item.note || "—"}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[13px] text-text-secondary">
                    {formatDay(item.created_at)}
                    {item.created_by && <span className="block">{item.created_by.startsWith("migracion") ? "Migración" : item.created_by}</span>}
                  </td>
                  {canManage && (
                    <td className="whitespace-nowrap px-2 py-1.5 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setRemoving(item)}
                        aria-label={`Quitar a ${supplierName(item)}`}
                        className="max-md:size-11"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AddDialog open={adding} onClose={() => setAdding(false)} listed={new Set(suppliers.map((item) => item.supplier_code))} />
      <RemoveDialog item={removing} onClose={() => setRemoving(null)} />
    </section>
  );
}

function AddDialog({ open, onClose, listed }: { open: boolean; onClose: () => void; listed: Set<string> }) {
  const add = useAddSettlementSupplier();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !add.isPending && onClose()}
      title="Agregar proveedor"
      description="El validador de pedidos reconocerá su apoyo completo, esté o no montado el descuento en el pedido."
      isForm
    >
      {open && <AddForm add={add} listed={listed} onDone={onClose} />}
    </Dialog>
  );
}

function AddForm({
  add,
  listed,
  onDone,
}: {
  add: ReturnType<typeof useAddSettlementSupplier>;
  listed: Set<string>;
  onDone: () => void;
}) {
  const id = useId();
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!supplier) {
      setError("Elige el proveedor.");
      return;
    }
    if (listed.has(supplier.value)) {
      setError(`${supplier.label} ya está en la lista.`);
      return;
    }
    add.mutate(
      { code: supplier.value, note: note.trim() || null },
      {
        onSuccess: (created) => {
          toast.success(`${created.supplier_name || supplier.label} liquida ahora el apoyo completo.`);
          onDone();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={add.isPending} className="min-w-0 space-y-4">
        <BasePicker config={SUPPLIER_PICKER} selected={supplier} onSelect={setSupplier} onClear={() => setSupplier(null)} />
        <Field label="Nota" htmlFor={`${id}-note`} optional>
          <Textarea
            id={`${id}-note`}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Acuerdo, quién lo confirmó…"
          />
        </Field>
      </fieldset>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={add.isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={add.isPending} className="max-md:h-11">
          {add.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Agregar proveedor
        </Button>
      </DialogFooter>
    </form>
  );
}

function RemoveDialog({ item, onClose }: { item: SettlementSupplier | null; onClose: () => void }) {
  const remove = useRemoveSettlementSupplier();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open && !remove.isPending) {
          setError(null);
          onClose();
        }
      }}
      title={item ? `¿Quitar a ${supplierName(item)}?` : "Quitar proveedor"}
      description="Sus apoyos se recompondrán solo con el descuento que traiga el pedido, hasta el margen óptimo."
    >
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={remove.isPending}>
          Cancelar
        </Button>
        <Button
          variant="danger"
          disabled={remove.isPending}
          onClick={() =>
            item &&
            remove.mutate(item.supplier_code, {
              onSuccess: () => {
                toast.success(`Se quitó a ${supplierName(item)}.`);
                setError(null);
                onClose();
              },
              onError: (failure) => setError(errorMessage(failure)),
            })
          }
        >
          {remove.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Quitar
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
