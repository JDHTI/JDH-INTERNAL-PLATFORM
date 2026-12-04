"use client";

import { useId, useMemo, useState } from "react";
import { toast } from "sonner";

import type { PickerReason } from "@/shared/components/reason-picker";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";
import { errorMessage } from "@/shared/lib/api-client";

import { useSetLineNote, useSetLinesReason, useSetOriginalOrder } from "../hooks/use-supplier-service-level";
import type { ReasonKind, SupplierLine } from "../types/supplier-service-level.types";

const count = new Intl.NumberFormat("es-CO");
const MAX_NOTE = 500;

export const KIND_LABEL: Record<ReasonKind, string> = { incumplimiento: "incumplimiento", faltante: "faltante" };

/** The observation of one line; empty takes it away. */
export function NoteDialog({ line, onClose }: { line: SupplierLine | null; onClose: () => void }) {
  return (
    <Dialog open={line !== null} onOpenChange={(next) => !next && onClose()} isForm narrow title="Observación de la línea" description={line ? `${line.document} · ${line.sku}` : undefined}>
      {line && <NoteForm key={line.line_key} line={line} onClose={onClose} />}
    </Dialog>
  );
}

function NoteForm({ line, onClose }: { line: SupplierLine; onClose: () => void }) {
  const id = useId();
  const [note, setNote] = useState(line.note ?? "");
  const save = useSetLineNote();
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({ lineKey: line.line_key, note: note.trim() || null }, { onSuccess: onClose });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Observación" htmlFor={id} hint="Vacía, se borra." error={note.length > MAX_NOTE ? `Pasa de ${MAX_NOTE} caracteres.` : null}>
        <Textarea id={id} value={note} onChange={(event) => setNote(event.target.value)} autoFocus />
      </Field>
      <DialogError message={save.isError ? errorMessage(save.error) : null} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending || note.length > MAX_NOTE}>
          {save.isPending ? "Guardando…" : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * The original order of a whole order, written by hand. The API checks it
 * (same supplier, another order, not later) and applies it to every line of
 * the order; going back to the automatic rule sends null.
 */
export function OriginalOrderDialog({ line, onClose }: { line: SupplierLine | null; onClose: () => void }) {
  return (
    <Dialog
      open={line !== null}
      onOpenChange={(next) => !next && onClose()}
      isForm
      narrow
      title="Corregir la orden original"
      description={line ? `${line.document} · C.O. ${line.co}. La corrección aplica a todas las líneas de la orden.` : undefined}
    >
      {line && <OriginalForm key={line.line_key} line={line} onClose={onClose} />}
    </Dialog>
  );
}

function OriginalForm({ line, onClose }: { line: SupplierLine; onClose: () => void }) {
  const id = useId();
  const manual = line.date_source === "manual";
  const [original, setOriginal] = useState(manual ? (line.original_document ?? "") : "");
  const save = useSetOriginalOrder();
  const send = (value: string | null) =>
    save.mutate(
      { co: line.co, document: line.document, original: value },
      {
        onSuccess: (result) => {
          toast.success(
            value === null
              ? `La orden ${result.document} vuelve a la regla automática.`
              : `Orden original de ${result.document}: ${result.correction?.original_document ?? value}, en ${count.format(result.items.length)} líneas.`
          );
          onClose();
        },
      }
    );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send(original.trim());
      }}
      className="space-y-4"
    >
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-xs text-text-secondary">Docto. referencia en SIESA</dt>
          <dd>{line.reference ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-text-secondary">Orden original que cuenta</dt>
          <dd>{line.original_document ?? "La propia orden"}</dd>
        </div>
      </dl>
      <Field label="Orden original" htmlFor={id} hint="ODC-35000 o 35000. Debe ser del mismo proveedor y no posterior.">
        <Input id={id} value={original} onChange={(event) => setOriginal(event.target.value)} maxLength={30} autoFocus />
      </Field>
      <DialogError message={save.isError ? errorMessage(save.error) : null} />
      <DialogFooter>
        {manual && (
          <Button type="button" variant="ghost" onClick={() => send(null)} disabled={save.isPending}>
            Volver a la regla automática
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending || !original.trim()}>
          {save.isPending ? "Guardando…" : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export interface BulkReason {
  kind: ReasonKind;
  /** Only the marked lines the kind applies to: the API refuses the whole call (422) if one does not. */
  lineKeys: string[];
  /** Marked lines left out because the kind does not apply to them. */
  excluded: number;
}

/** One reason of one kind for the eligible marked lines (up to 500): late ones for delay, ones with quantity pending for shortage. */
export function BulkReasonDialog({
  bulk,
  reasons,
  onClose,
  onDone,
}: {
  bulk: BulkReason | null;
  reasons: (PickerReason & { kind: ReasonKind })[] | undefined;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Dialog
      open={bulk !== null}
      onOpenChange={(next) => !next && onClose()}
      isForm
      narrow
      title={bulk ? `Motivo de ${KIND_LABEL[bulk.kind]} para ${count.format(bulk.lineKeys.length)} ${bulk.lineKeys.length === 1 ? "línea" : "líneas"}` : "Motivo"}
      description={bulk ? bulkDescription(bulk) : undefined}
    >
      {bulk && <BulkForm key={bulk.kind + bulk.lineKeys.length} bulk={bulk} reasons={reasons} onClose={onClose} onDone={onDone} />}
    </Dialog>
  );
}

function bulkDescription(bulk: BulkReason): string {
  const applies = bulk.kind === "incumplimiento" ? "las líneas incumplidas" : "las líneas con cantidad pendiente";
  const left =
    bulk.excluded > 0
      ? ` ${count.format(bulk.excluded)} de las marcadas no ${bulk.excluded === 1 ? "aplica y queda" : "aplican y quedan"} por fuera.`
      : "";
  return `Solo va a ${applies}; reemplaza el motivo que ya tenían.${left}`;
}

function BulkForm({
  bulk,
  reasons,
  onClose,
  onDone,
}: {
  bulk: BulkReason;
  reasons: (PickerReason & { kind: ReasonKind })[] | undefined;
  onClose: () => void;
  onDone: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const save = useSetLinesReason();
  const options = useMemo(
    () =>
      (reasons ?? [])
        .filter((item) => item.kind === bulk.kind && item.is_active)
        .map((item) => ({ value: item.id, label: item.detail ? `${item.name} · ${item.detail}` : item.name })),
    [reasons, bulk.kind]
  );
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate(
      { kind: bulk.kind, lineKeys: bulk.lineKeys, reasonId: reason },
      {
        onSuccess: (result) => {
          toast.success(
            `Motivo asignado a ${count.format(result.updated)} ${result.updated === 1 ? "línea" : "líneas"}${bulk.excluded > 0 ? `; ${count.format(bulk.excluded)} de la selección quedaron por fuera` : ""}.`
          );
          onDone();
          onClose();
        },
      }
    );
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {bulk.lineKeys.length === 0 && (
        <p className="text-sm">Ninguna de las líneas marcadas admite un motivo de {KIND_LABEL[bulk.kind]}.</p>
      )}
      <Field label="Motivo" htmlFor={id}>
        <SearchableDropdown
          id={id}
          value={reason}
          options={options}
          onValueChange={setReason}
          placeholder={reasons ? "Elige el motivo" : "Cargando motivos…"}
          emptyMessage="Ningún motivo con ese texto."
          clearLabel="Quitar el motivo elegido"
          disabled={!reasons}
        />
      </Field>
      <DialogError message={save.isError ? errorMessage(save.error) : null} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!reason || save.isPending || bulk.lineKeys.length === 0}>
          {save.isPending ? "Guardando…" : "Asignar motivo"}
        </Button>
      </DialogFooter>
    </form>
  );
}
