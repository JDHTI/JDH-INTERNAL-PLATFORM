"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { fractionToPercentInput, percentInputToFraction } from "@/features/commercial-masters/lib/margins";
import BasePicker, { SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Segmented } from "@/shared/components/ui/segmented";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { errorMessage } from "@/shared/lib/api-client";

import { useSaveException, useScopeOptions } from "../hooks/use-margin-rules";
import { CHANNEL_LABELS, SCOPES, SCOPE_LABELS, recomputeMessage, supplierLabel } from "../lib/format";
import type { MarginChannel, MarginException, MarginScope } from "../types/margin-rules.types";

/** `"new"` adds one; an exception edits it. */
export type ExceptionTarget = MarginException | "new";

const ALL_CHANNELS = "todos";
const CHANNEL_OPTIONS = [
  { value: ALL_CHANNELS, label: "Todos (Food Service, Mayoristas y Masivo Food)" },
  ...(Object.keys(CHANNEL_LABELS) as MarginChannel[]).map((channel) => ({ value: channel, label: CHANNEL_LABELS[channel] })),
];

/** Replaces the supplier's margin in one channel, or the three, for a SKU, a group, a subcategory or a category. */
export default function ExceptionDialog({
  target,
  supplierNames,
  onClose,
}: {
  target: ExceptionTarget | null;
  /** Supplier names by code, to show the supplier of an exception being edited. */
  supplierNames: Map<string, string | null>;
  onClose: () => void;
}) {
  const save = useSaveException();
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      isForm
      title={target === "new" || target === null ? "Agregar excepción" : "Editar excepción"}
      description="Sin proveedor, la excepción aplica a los productos de cualquier proveedor. Market no tiene excepciones: sale solo del proveedor."
    >
      {target !== null && (
        <ExceptionForm key={target === "new" ? "new" : target.id} target={target} supplierNames={supplierNames} save={save} onDone={onClose} />
      )}
    </Dialog>
  );
}

function ExceptionForm({
  target,
  supplierNames,
  save,
  onDone,
}: {
  target: ExceptionTarget;
  supplierNames: Map<string, string | null>;
  save: ReturnType<typeof useSaveException>;
  onDone: () => void;
}) {
  const id = useId();
  const current = target === "new" ? null : target;
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(
    current?.supplier_code
      ? { value: current.supplier_code, label: supplierLabel(current.supplier_code, supplierNames.get(current.supplier_code)), hint: `Código ${current.supplier_code}` }
      : null
  );
  const [scope, setScope] = useState<MarginScope>(current?.scope ?? "grupo");
  const [value, setValue] = useState(current?.value ?? "");
  const [channel, setChannel] = useState<string>(current?.channel ?? ALL_CHANNELS);
  const [margin, setMargin] = useState(fractionToPercentInput(current?.margin));
  const [note, setNote] = useState(current?.note ?? "");
  const [errors, setErrors] = useState<{ value?: string; margin?: string }>({});
  const [error, setError] = useState<string | null>(null);

  const supplierCode = supplier?.value ?? null;
  const options = useScopeOptions(scope, supplierCode);
  // A value typed before the supplier changed may not be among the new options: keep it listed.
  const listed = options.data ?? [];
  const valueOptions = (value && !listed.includes(value) ? [value, ...listed] : listed).map((item) => ({ value: item, label: item }));
  const needsSupplier = scope === "sku" && supplierCode === null;

  const changeScope = (next: MarginScope) => {
    setScope(next);
    setValue("");
  };
  const changeSupplier = (next: AutocompleteOption | null) => {
    setSupplier(next);
    // A SKU belongs to one supplier; a group or a category may be any supplier's.
    if (scope === "sku") setValue("");
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const found: { value?: string; margin?: string } = {};
    if (needsSupplier) {
      setError("Una excepción por referencia necesita el proveedor.");
      return;
    }
    if (value.trim() === "") found.value = `Elige ${scope === "sku" ? "la referencia" : `el valor de ${SCOPE_LABELS[scope].toLowerCase()}`}.`;
    const fraction = percentInputToFraction(margin);
    if (fraction === null) found.margin = "Escribe el margen.";
    else if (fraction === "invalid") found.margin = "Escribe un porcentaje mayor que 0 y menor que 100.";
    setErrors(found);
    if (Object.keys(found).length > 0 || fraction === null || fraction === "invalid") return;

    save.mutate(
      {
        id: current?.id ?? null,
        input: {
          supplier_code: supplierCode,
          scope,
          value: value.trim(),
          channel: channel === ALL_CHANNELS ? null : (channel as MarginChannel),
          margin: fraction,
          note: note.trim() || null,
        },
      },
      {
        onSuccess: ({ recompute }) => {
          toast.success(`Excepción ${current ? "guardada" : "agregada"}. ${recomputeMessage(recompute)}`);
          onDone();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        <div className="space-y-1">
          <BasePicker config={SUPPLIER_PICKER} selected={supplier} onSelect={changeSupplier} onClear={() => changeSupplier(null)} />
          <p className="text-[13px] text-text-secondary">
            {scope === "sku" ? "Obligatorio para una referencia." : "Opcional: vacío, aplica a todos los proveedores."}
          </p>
        </div>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium" aria-hidden="true">
            Tipo
          </span>
          <Segmented
            label="Tipo de excepción"
            value={scope}
            options={SCOPES.map((item) => ({ value: item, label: SCOPE_LABELS[item] }))}
            onChange={changeScope}
            className="max-w-full overflow-x-auto"
          />
        </div>

        <Field label={SCOPE_LABELS[scope]} htmlFor={`${id}-value`} error={errors.value}>
          <Dropdown
            id={`${id}-value`}
            searchable
            searchPlaceholder={scope === "sku" ? "Buscar referencia" : `Buscar ${SCOPE_LABELS[scope].toLowerCase()}`}
            placeholder={
              needsSupplier
                ? "Elige primero el proveedor"
                : options.isPending
                  ? "Cargando…"
                  : options.isError
                    ? "No se pudo cargar la lista"
                    : `Elige ${scope === "sku" ? "la referencia" : SCOPE_LABELS[scope].toLowerCase()}`
            }
            emptyMessage={supplierCode ? "Ese proveedor no tiene productos con ese valor." : "Nada coincide con la búsqueda."}
            disabled={needsSupplier || options.isPending}
            aria-invalid={errors.value ? true : undefined}
            options={valueOptions}
            value={value}
            onValueChange={(next) => {
              setValue(next);
              if (errors.value) setErrors((state) => ({ ...state, value: undefined }));
            }}
          />
        </Field>
        {options.isError && <p role="alert" className="text-[13px] text-danger">{errorMessage(options.error)}</p>}

        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
          <Field label="Canal" htmlFor={`${id}-channel`}>
            <Dropdown id={`${id}-channel`} options={CHANNEL_OPTIONS} value={channel} onValueChange={setChannel} />
          </Field>
          <Field label="Margen (%)" htmlFor={`${id}-margin`} error={errors.margin}>
            <Input
              id={`${id}-margin`}
              inputMode="decimal"
              placeholder="Por ejemplo 18 o 18,5"
              value={margin}
              aria-invalid={errors.margin ? true : undefined}
              onChange={(event) => {
                setMargin(event.target.value);
                if (errors.margin) setErrors((state) => ({ ...state, margin: undefined }));
              }}
            />
          </Field>
        </div>

        <Field label="Observación" htmlFor={`${id}-note`} optional>
          <Textarea id={`${id}-note`} rows={2} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </fieldset>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {current ? "Guardar excepción" : "Agregar excepción"}
        </Button>
      </DialogFooter>
    </form>
  );
}
