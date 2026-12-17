"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { fractionToPercentInput, percentInputToFraction } from "@/features/commercial-masters/lib/margins";
import BasePicker, { SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { errorMessage } from "@/shared/lib/api-client";

import { useSaveSupplier } from "../hooks/use-margin-rules";
import { SUPPLIER_CHANNELS, recomputeMessage, supplierLabel, type SupplierChannel } from "../lib/format";
import type { SupplierMargin } from "../types/margin-rules.types";

/**
 * What the dialog opens on: a supplier already configured, one picked from «Sin configurar»
 * (code and name only), or `"new"` to pick it here.
 */
export type SupplierTarget = SupplierMargin | { supplier_code: string; supplier_name: string | null } | "new";

/** Sets a supplier's four margins; every product of it takes them unless an exception says otherwise. */
export default function SupplierDialog({ target, onClose }: { target: SupplierTarget | null; onClose: () => void }) {
  const save = useSaveSupplier();
  const title =
    target === null || target === "new" ? "Configurar proveedor" : `Márgenes de ${supplierLabel(target.supplier_code, target.supplier_name)}`;
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      isForm
      title={title}
      description="Todos sus productos toman estos márgenes, salvo los que tengan una excepción. Un canal vacío deja ese margen vacío."
    >
      {target !== null && <SupplierForm key={target === "new" ? "new" : target.supplier_code} target={target} save={save} onDone={onClose} />}
    </Dialog>
  );
}

function SupplierForm({
  target,
  save,
  onDone,
}: {
  target: SupplierTarget;
  save: ReturnType<typeof useSaveSupplier>;
  onDone: () => void;
}) {
  const id = useId();
  const current = target !== "new" && "food" in target ? target : null;
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(
    target === "new" ? null : { value: target.supplier_code, label: supplierLabel(target.supplier_code, target.supplier_name), hint: `Código ${target.supplier_code}` }
  );
  const [values, setValues] = useState<Record<SupplierChannel, string>>(() => ({
    food: fractionToPercentInput(current?.food),
    mayoristas: fractionToPercentInput(current?.mayoristas),
    masivo_food: fractionToPercentInput(current?.masivo_food),
    market: fractionToPercentInput(current?.market),
  }));
  const [note, setNote] = useState(current?.note ?? "");
  const [errors, setErrors] = useState<Partial<Record<SupplierChannel, string>>>({});
  const [error, setError] = useState<string | null>(null);

  const allEmpty = SUPPLIER_CHANNELS.every(({ key }) => values[key].trim() === "");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!supplier) {
      setError("Elige el proveedor.");
      return;
    }
    const found: Partial<Record<SupplierChannel, string>> = {};
    const fractions: Partial<Record<SupplierChannel, string | null>> = {};
    for (const { key } of SUPPLIER_CHANNELS) {
      const fraction = percentInputToFraction(values[key]);
      if (fraction === "invalid") found[key] = "Escribe un porcentaje mayor que 0 y menor que 100.";
      else fractions[key] = fraction;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (allEmpty && current === null) {
      setError("Escribe al menos un margen.");
      return;
    }
    save.mutate(
      {
        code: supplier.value,
        input: {
          food: fractions.food ?? null,
          mayoristas: fractions.mayoristas ?? null,
          masivo_food: fractions.masivo_food ?? null,
          market: fractions.market ?? null,
          note: note.trim() || null,
        },
      },
      {
        onSuccess: ({ recompute }) => {
          toast.success(`${allEmpty ? "Proveedor quitado" : "Márgenes guardados"}. ${recomputeMessage(recompute)}`);
          onDone();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        {target === "new" ? (
          <BasePicker config={SUPPLIER_PICKER} selected={supplier} onSelect={setSupplier} onClear={() => setSupplier(null)} />
        ) : (
          <p className="text-sm">
            <span className="font-medium">{supplier?.label}</span>
            <span className="text-text-secondary"> · Código {target.supplier_code}</span>
          </p>
        )}
        <div className="grid grid-cols-2 gap-x-4 gap-y-4">
          {SUPPLIER_CHANNELS.map(({ key, label }) => (
            <Field key={key} label={`${label} (%)`} htmlFor={`${id}-${key}`} error={errors[key]}>
              <Input
                id={`${id}-${key}`}
                inputMode="decimal"
                placeholder="Vacío"
                value={values[key]}
                aria-invalid={errors[key] ? true : undefined}
                onChange={(event) => {
                  const next = event.target.value;
                  setValues((state) => ({ ...state, [key]: next }));
                  if (errors[key]) setErrors((state) => ({ ...state, [key]: undefined }));
                }}
              />
            </Field>
          ))}
        </div>
        <p className="text-[13px] text-text-secondary">
          En porcentaje, por ejemplo 18 o 18,5. Masivo Food y Market toman el de Food Service cuando quedan vacíos.
        </p>
        {allEmpty && current !== null && (
          <Alert severity="warning">
            Con los cuatro vacíos el proveedor se quita: sus productos quedan sin margen y pasan a «Sin configurar».
          </Alert>
        )}
        <Field label="Observación" htmlFor={`${id}-note`} optional>
          <Textarea id={`${id}-note`} rows={2} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </fieldset>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant={allEmpty && current !== null ? "danger" : "primary"} disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {allEmpty && current !== null ? "Quitar proveedor" : "Guardar márgenes"}
        </Button>
      </DialogFooter>
    </form>
  );
}
