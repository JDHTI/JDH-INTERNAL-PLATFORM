"use client";

import { useId, useMemo, useState } from "react";
import { toast } from "sonner";

import type { PickerReason } from "@/shared/components/reason-picker";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field } from "@/shared/components/ui/field";
import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";
import { errorMessage } from "@/shared/lib/api-client";

import { useSetEntryReasons } from "../hooks/use-costs";

const count = new Intl.NumberFormat("es-CO");

/**
 * One reason for the marked entry lines (up to 500 per call); each becomes a
 * novelty if it was not one. The reason replaces the one a line had.
 */
export default function EntryReasonsDialog({
  lineKeys,
  reasons,
  onClose,
  onDone,
}: {
  lineKeys: string[] | null;
  reasons: PickerReason[] | undefined;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Dialog
      open={lineKeys !== null}
      onOpenChange={(next) => !next && onClose()}
      isForm
      narrow
      title={lineKeys ? `Motivo de ${count.format(lineKeys.length)} ${lineKeys.length === 1 ? "línea" : "líneas"}` : "Motivo"}
      description="Todas quedan con el mismo motivo; reemplaza el que ya tenían."
    >
      {lineKeys && <AssignForm lineKeys={lineKeys} reasons={reasons} onClose={onClose} onDone={onDone} />}
    </Dialog>
  );
}

function AssignForm({
  lineKeys,
  reasons,
  onClose,
  onDone,
}: {
  lineKeys: string[];
  reasons: PickerReason[] | undefined;
  onClose: () => void;
  onDone: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const save = useSetEntryReasons();
  const options = useMemo(
    () => (reasons ?? []).filter((item) => item.is_active).map((item) => ({ value: item.id, label: item.detail ? `${item.name} · ${item.detail}` : item.name })),
    [reasons]
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate(
      { lineKeys, reasonId: reason },
      {
        onSuccess: (result) => {
          toast.success(`Motivo asignado a ${count.format(result.updated)} ${result.updated === 1 ? "línea" : "líneas"}.`);
          onDone();
          onClose();
        },
      }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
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
        <Button type="submit" disabled={!reason || save.isPending}>
          {save.isPending ? "Guardando…" : "Asignar motivo"}
        </Button>
      </DialogFooter>
    </form>
  );
}
