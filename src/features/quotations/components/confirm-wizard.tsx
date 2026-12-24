"use client";

import { useId, useState } from "react";
import { Check, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field } from "@/shared/components/ui/field";
import { errorMessage } from "@/shared/lib/api-client";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useConfirmQuotation } from "../hooks/use-quotations";
import { formatCount } from "../lib/format";
import { hasSeveralLists } from "../lib/target-list";
import type { ListAction, Quotation } from "../types/quotations.types";
import ListChoice from "./list-choice";
import { tomorrow } from "./review-dialogs";

/** List 1 (GENERAL, some 28,000 customers) is never written over from here. */
export const isGeneralList = (quotation: Quotation) => quotation.warnings.some((warning) => warning.code === "lista_general");

/** A list update's own confirmation: it has no offer and always writes over its list. */
export function ConfirmDialog({ quotation, open, onOpenChange }: { quotation: Quotation; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      isForm
      title="Confirmar la actualización"
      description="Al enviarla pasa a validación del área BI y queda bloqueada para editar hasta que la validen o la devuelvan."
    >
      {open && <ListConfirm quotation={quotation} onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

/**
 * A list update has no offer and always writes over its own list: one step,
 * the list and who shares it, and from when the prices hold.
 */
function ListConfirm({ quotation, onClose }: { quotation: Quotation; onClose: () => void }) {
  const confirm = useConfirmQuotation(quotation.id);
  const dateId = useId();
  const [activation, setActivation] = useState(quotation.activation_date ?? tomorrow());
  const [error, setError] = useState<string | null>(null);
  const failing = quotation.lines.filter((line) => line.is_active && line.compliance !== null && line.compliance !== "cumple").length;
  const priced = quotation.lines.filter((line) => line.is_active && line.new_price !== null).length;
  const shared = quotation.price_list_customers ?? 0;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    confirm.mutate(
      { version: quotation.version, options: { list_action: "actualizacion", activation_date: activation } },
      {
        onSuccess: () => {
          toast.success("Actualización enviada a validación del área BI.");
          onClose();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {priced === 0 && <Alert severity="danger">No hay precios nuevos. Escribe al menos uno antes de pedir la lista.</Alert>}
      {failing > 0 && <BelowRuleAlert count={failing} />}
      <p className="text-sm">
        Actualiza la lista <span className="font-mono font-semibold">{quotation.price_list_id ?? "—"}</span>
        {quotation.price_list_name && <span className="text-text-secondary"> {quotation.price_list_name}</span>} con{" "}
        <strong className="tabular-nums">{formatCount(priced)}</strong> {priced === 1 ? "precio nuevo" : "precios nuevos"}.
        {shared > 1 && (
          <span className="mt-1 block text-text-secondary">
            La tienen <strong className="tabular-nums text-text-primary">{formatCount(shared)}</strong> clientes activos: al cargarla en SIESA,
            estos precios les cambian a todos.
          </span>
        )}
      </p>
      <div className="max-w-56">
        <Field label="Fecha de activación" htmlFor={dateId} hint="Desde cuándo rige el precio en SIESA.">
          <DatePicker id={dateId} value={activation} onChange={setActivation} min={toIso(new Date())} aria-describedby={`${dateId}-hint`} />
        </Field>
      </div>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={confirm.isPending} className="max-md:h-11">Cancelar</Button>
        <Button type="submit" disabled={priced === 0 || confirm.isPending} className="max-md:h-11">
          {confirm.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Enviar a validación
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Lines under the rule no longer stop anyone: they go to the validator as an alert. */
export function BelowRuleAlert({ count }: { count: number }) {
  return (
    <Alert severity="warning">
      {count === 1 ? "1 referencia con precio nuevo queda" : `${formatCount(count)} referencias con precio nuevo quedan`} bajo la regla
      (bajo el mínimo, sin margen objetivo o sin costo). Puedes enviarla igual: el validador las verá marcadas.
    </Alert>
  );
}

/** Where a wizard is, in words for assistive tech and as numbered steps on screen. */
export function Stepper({ steps, current, label }: { steps: readonly string[]; current: number; label: string }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]" aria-label={label}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step} aria-current={active ? "step" : undefined} className="flex items-center gap-2">
            {index > 0 && <span className="h-px w-4 bg-border-control" aria-hidden="true" />}
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                active ? "border-primary bg-primary text-text-on-primary" : done ? "border-primary text-text-primary" : "border-border-control text-text-secondary"
              )}
              aria-hidden="true"
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span className={cn(active ? "font-semibold text-text-primary" : "text-text-secondary")}>
              <span className="sr-only">Paso {index + 1} de {steps.length}: </span>
              {step}
              {done && <span className="sr-only"> (listo)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The list the prices go to and from when. On a creation the validator gives
 * the list its code, so nothing is asked here.
 */
export function SiesaStep({
  quotation,
  action,
  activation,
  onActivation,
  choice,
}: {
  quotation: Quotation;
  action: ListAction;
  activation: string;
  onActivation: (date: string) => void;
  /** The API asked which of the customer's lists to update. */
  choice: { lists: string[]; detail: string; value: string; onChange: (list: string) => void } | null;
}) {
  const dateId = useId();
  const shared = quotation.price_list_customers ?? 0;

  return (
    <div className="space-y-5">
      {action === "actualizacion" && choice ? (
        <div className="space-y-2">
          <ListChoice {...choice} />
          <p className="text-[13px] text-text-secondary">
            Solo se actualiza la lista que elijas; las otras quedan igual. Si más clientes la tienen, estos precios les cambian a todos.
          </p>
        </div>
      ) : action === "actualizacion" && hasSeveralLists(quotation) ? (
        <p className="text-sm">Las sucursales del cliente tienen listas distintas. Si hay más de una para actualizar, la eliges al enviar.</p>
      ) : action === "actualizacion" ? (
        <p className="text-sm">
          Actualiza la lista <span className="font-mono font-semibold">{quotation.price_list_id ?? "—"}</span>
          {quotation.price_list_name && <span className="text-text-secondary"> {quotation.price_list_name}</span>}
          {shared > 1 && (
            <span className="mt-1 block text-text-secondary">
              La comparten <strong className="tabular-nums text-text-primary">{formatCount(shared)}</strong> clientes activos: al cargarla en
              SIESA, estos precios les cambian a todos. Si el ajuste es solo para este cliente, crea una lista.
            </span>
          )}
        </p>
      ) : (
        <p className="text-sm text-text-secondary">
          Al validar, el área BI le pone a la lista nueva su código y su descripción. Asignarla al cliente se hace a mano en SIESA.
        </p>
      )}

      <div className="max-w-56">
        <Field label="Fecha de activación" htmlFor={dateId} hint="Desde cuándo rige el precio en SIESA.">
          <DatePicker id={dateId} value={activation} onChange={onActivation} min={toIso(new Date())} aria-describedby={`${dateId}-hint`} />
        </Field>
      </div>
    </div>
  );
}

export function ActionOption<T extends string>({
  name,
  value,
  checked,
  onChange,
  disabled = false,
  title,
  hint,
}: {
  name: string;
  value: T;
  checked: boolean;
  onChange: (value: T) => void;
  disabled?: boolean;
  title: string;
  /** What the option does, or why it is off. */
  hint: string;
}) {
  return (
    <label
      className={cn(
        "flex gap-3 rounded-md border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        disabled ? "cursor-not-allowed border-border-control opacity-60" : "cursor-pointer",
        checked && !disabled ? "border-primary bg-primary-subtle" : !disabled && "border-border-control hover:bg-canvas-subtle"
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-0.5 size-4 accent-[var(--primary)]"
      />
      <span className="space-y-0.5">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-[13px] text-text-secondary">{hint}</span>
      </span>
    </label>
  );
}
