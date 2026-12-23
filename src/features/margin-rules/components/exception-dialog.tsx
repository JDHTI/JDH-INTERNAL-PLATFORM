"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { fractionToPercentInput, percentInputToFraction } from "@/features/commercial-masters/lib/margins";
import BasePicker, { SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import ReferencesField from "@/shared/components/references-field";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field, Textarea } from "@/shared/components/ui/field";
import { InfoPopover } from "@/shared/components/ui/info-popover";
import { Input } from "@/shared/components/ui/input";
import { Segmented } from "@/shared/components/ui/segmented";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { errorMessage } from "@/shared/lib/api-client";
import { parseReferenceText } from "@/shared/lib/references";

import { useSaveException, useSaveSkuExceptions, useScopeOptions } from "../hooks/use-margin-rules";
import { CHANNEL_LABELS, SCOPES, SCOPE_LABELS, formatCount, recomputeMessage, supplierLabel } from "../lib/format";
import type { MarginChannel, MarginException, MarginScope, SkuExceptionsInput, SkuExceptionsReport as Report } from "../types/margin-rules.types";
import SkuExceptionsReport from "./sku-exceptions-report";

/** The API's limit of references in one go. */
const MAX_SKUS = 1000;

/** `"new"` adds one; an exception edits it. */
export type ExceptionTarget = MarginException | "new";

const ALL_CHANNELS = "todos";
const CHANNEL_OPTIONS = [
  { value: ALL_CHANNELS, label: "Todos (Food Service, Mayoristas y Masivo Food)" },
  ...(Object.keys(CHANNEL_LABELS) as MarginChannel[]).map((channel) => ({ value: channel, label: CHANNEL_LABELS[channel] })),
];

/**
 * Replaces the supplier's margin in one channel, or the three, for a SKU, a group, a subcategory
 * or a category. New ones by SKU take many references at once (API #248), each its own exception,
 * and are simulated before they are saved.
 */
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
  const saveMany = useSaveSkuExceptions();
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && !save.isPending && !saveMany.isPending && onClose()}
      isForm
      title={target === "new" || target === null ? "Agregar excepción" : "Editar excepción"}
      description="Sin proveedor, la excepción aplica a los productos de cualquier proveedor. Market no tiene excepciones: sale solo del proveedor."
    >
      {target !== null && (
        <ExceptionForm key={target === "new" ? "new" : target.id} target={target} supplierNames={supplierNames} save={save} saveMany={saveMany} onDone={onClose} />
      )}
    </Dialog>
  );
}

function ExceptionForm({
  target,
  supplierNames,
  save,
  saveMany,
  onDone,
}: {
  target: ExceptionTarget;
  supplierNames: Map<string, string | null>;
  save: ReturnType<typeof useSaveException>;
  saveMany: ReturnType<typeof useSaveSkuExceptions>;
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

  // Many references at once: only new ones by SKU. An edit stays on its single one.
  const many = current === null && scope === "sku";
  const [text, setText] = useState("");
  const { skus } = parseReferenceText(text);
  const tooMany = skus.length > MAX_SKUS;
  const fraction = percentInputToFraction(margin);
  const chosenChannel = channel === ALL_CHANNELS ? null : (channel as MarginChannel);
  const manyInput: SkuExceptionsInput | null =
    many && supplierCode !== null && skus.length > 0 && !tooMany && fraction !== null && fraction !== "invalid"
      ? { supplier_code: supplierCode, skus, channel: chosenChannel, margin: fraction, note: note.trim() || null }
      : null;
  // A simulation holds only for what it simulated: any change to the form drops it.
  const [simulated, setSimulated] = useState<{ key: string; report: Report } | null>(null);
  const review = manyInput !== null && simulated?.key === JSON.stringify(manyInput) ? simulated.report : null;
  const toSave = review ? review.created + review.updated : 0;
  const pending = save.isPending || saveMany.isPending;
  const endRef = useRef<HTMLDivElement>(null);
  // The report grows over the buttons: they are brought back into view.
  useEffect(() => {
    if (simulated) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [simulated]);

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
    if (many) {
      if (skus.length === 0) found.value = "Escribe al menos una referencia.";
      else if (tooMany) found.value = `Son ${formatCount(skus.length)} referencias; el máximo por vez es ${formatCount(MAX_SKUS)}.`;
    } else if (value.trim() === "") found.value = `Elige ${scope === "sku" ? "la referencia" : `el valor de ${SCOPE_LABELS[scope].toLowerCase()}`}.`;
    if (fraction === null) found.margin = "Escribe el margen.";
    else if (fraction === "invalid") found.margin = "Escribe un porcentaje mayor que 0 y menor que 100.";
    setErrors(found);
    if (Object.keys(found).length > 0 || fraction === null || fraction === "invalid") return;

    if (manyInput) {
      const apply = review !== null;
      if (apply && toSave === 0) return;
      saveMany.mutate(
        { input: manyInput, apply },
        {
          onSuccess: (report) => {
            if (!apply) {
              setSimulated({ key: JSON.stringify(manyInput), report });
              return;
            }
            toast.success(`${savedText(report)}${report.recompute ? ` ${recomputeMessage(report.recompute)}` : ""}`);
            onDone();
          },
          onError: (failure) => setError(errorMessage(failure)),
        }
      );
      return;
    }

    save.mutate(
      {
        id: current?.id ?? null,
        input: {
          supplier_code: supplierCode,
          scope,
          value: value.trim(),
          channel: chosenChannel,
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
      <fieldset disabled={pending} className="min-w-0 space-y-4">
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

        {many && (
          <ReferencesField
            id={`${id}-skus`}
            label="Referencias"
            info={
              <InfoPopover label="Cómo agregar varias referencias" iconOnly>
                Escribe varias separadas por comas o pega una columna de Excel. Cada una queda como una excepción aparte; si ya
                tiene una para ese canal, se actualiza.
              </InfoPopover>
            }
            value={text}
            onChange={(next) => {
              setText(next);
              if (errors.value) setErrors((state) => ({ ...state, value: undefined }));
            }}
            error={errors.value}
            className="min-h-24"
          />
        )}
        <Field label={many ? "Buscar referencia del proveedor" : SCOPE_LABELS[scope]} htmlFor={`${id}-value`} error={many ? undefined : errors.value}>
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
                    : many
                      ? "Elige una para agregarla"
                      : `Elige ${scope === "sku" ? "la referencia" : SCOPE_LABELS[scope].toLowerCase()}`
            }
            emptyMessage={supplierCode ? "Ese proveedor no tiene productos con ese valor." : "Nada coincide con la búsqueda."}
            disabled={needsSupplier || options.isPending}
            aria-invalid={!many && errors.value ? true : undefined}
            // With many, the search adds to the list above, which is what gets saved.
            options={many ? valueOptions.filter((option) => !skus.includes(option.value)) : valueOptions}
            value={value}
            onValueChange={(next) => {
              if (many) setText((written) => (written.trim() === "" ? next : `${written.trimEnd()}\n${next}`));
              else setValue(next);
              if (errors.value) setErrors((state) => ({ ...state, value: undefined }));
            }}
          />
        </Field>
        {options.isError && <p role="alert" className="text-[13px] text-danger">{errorMessage(options.error)}</p>}

        {/* grid-cols-1, not auto: the channel's long name is cut inside its control instead of widening a phone's dialog. */}
        <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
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
      {review && manyInput && <SkuExceptionsReport report={review} margin={manyInput.margin} />}
      <span role="status" className="sr-only">
        {review ? `Revisadas: se crean ${review.created}, se actualizan ${review.updated} y quedan por fuera ${review.rejected.length}.` : ""}
      </span>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending || (review !== null && toSave === 0)}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {many ? manyLabel(review, toSave, skus.length, pending) : current ? "Guardar excepción" : "Agregar excepción"}
        </Button>
      </DialogFooter>
      <div ref={endRef} />
    </form>
  );
}

const exceptionsText = (n: number) => (n === 1 ? "1 excepción" : `${formatCount(n)} excepciones`);

/** The button of many references: first it reviews them, then it says how many it saves. */
function manyLabel(review: Report | null, toSave: number, written: number, pending: boolean): string {
  if (review) return pending ? "Guardando…" : toSave === 0 ? "Nada para guardar" : `Guardar ${exceptionsText(toSave)}`;
  if (pending) return "Revisando…";
  return written > 1 ? `Revisar ${formatCount(written)} referencias` : "Revisar";
}

/** «3 excepciones agregadas y 2 actualizadas.» */
function savedText({ created, updated }: Report): string {
  const parts = [
    created > 0 && `${exceptionsText(created)} ${created === 1 ? "agregada" : "agregadas"}`,
    updated > 0 && `${created > 0 ? formatCount(updated) : exceptionsText(updated)} ${updated === 1 ? "actualizada" : "actualizadas"}`,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(" y ")}.` : "Ninguna excepción cambió.";
}
