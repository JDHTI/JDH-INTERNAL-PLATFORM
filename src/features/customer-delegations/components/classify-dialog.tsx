"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import EmployeeEmailField from "@/features/admin/components/employee-email-field";
import { normalizeCompanyEmail } from "@/features/admin/lib/company-email";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field, Textarea } from "@/shared/components/ui/field";
import { errorMessage } from "@/shared/lib/api-client";

import { useClassifications, useClassifyPerson } from "../hooks/use-customer-delegations";
import { LEVEL_HINTS, LEVEL_LABELS, todayIso } from "../lib/format";
import type { ClassifiedUser } from "../types/customer-delegations.types";

const NO_QUOTER_WARNING =
  "no tiene el Cotizador ni Actualización de listas en ninguna de sus áreas. La clasificación queda guardada, pero no le sirve hasta que su rol le dé uno de esos módulos.";

/**
 * Classifies someone new, found by their corporate e-mail (`POST /users`), or changes the
 * classification of someone already classified (`PUT /users/{id}`). The level comes with the
 * classification, so the form says what it opens.
 */
export default function ClassifyDialog({ target, onClose }: { target: ClassifiedUser | "new" | null; onClose: () => void }) {
  const save = useClassifyPerson();
  const editing = target !== null && target !== "new" ? target : null;
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      isForm
      title={editing ? `Clasificación de ${editing.user.name || editing.user.email}` : "Clasificar persona"}
      description="La clasificación dice qué clientes ve la persona en el cotizador. No le da el módulo: eso lo da su rol en el área."
    >
      {target !== null && <ClassifyForm key={editing?.id ?? "new"} person={editing} save={save} onDone={onClose} />}
    </Dialog>
  );
}

function ClassifyForm({
  person,
  save,
  onDone,
}: {
  person: ClassifiedUser | null;
  save: ReturnType<typeof useClassifyPerson>;
  onDone: () => void;
}) {
  const id = useId();
  const classifications = useClassifications(false);
  const [email, setEmail] = useState("");
  const [classificationId, setClassificationId] = useState(person?.classification.id ?? "");
  const [from, setFrom] = useState(person?.valid_from ?? todayIso());
  const [until, setUntil] = useState(person?.valid_until ?? "");
  const [note, setNote] = useState(person?.note ?? "");
  const [errors, setErrors] = useState<Partial<Record<"email" | "classification" | "from" | "until", string>>>({});
  const [error, setError] = useState<string | null>(null);

  // The active ones, plus the person's own even if it was switched off since.
  const options = [...(classifications.data ?? [])];
  if (person && !options.some((item) => item.id === person.classification.id)) options.push(person.classification);
  const chosen = options.find((item) => item.id === classificationId) ?? null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const found: typeof errors = {};
    let normalized: string | null = null;
    if (!person) {
      const parsed = normalizeCompanyEmail(email);
      if (parsed.ok) normalized = parsed.email;
      else found.email = parsed.error;
    }
    if (!classificationId) found.classification = "Elige la clasificación.";
    if (!from) found.from = "Escribe desde cuándo rige.";
    if (from && until && until < from) found.until = "La fecha de fin no puede ser anterior a la de inicio.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const input = { classification_id: classificationId, valid_from: from, valid_until: until || null, note: note.trim() || null };
    save.mutate(person ? { kind: "edit", userId: person.user.id, input } : { kind: "new", input: { ...input, email: normalized as string } }, {
      onSuccess: (saved) => {
        const name = saved.user.name || saved.user.email;
        toast.success(`${name} quedó como ${saved.classification.name}.`);
        // Not a blocker: the API saves it and says so, and the person needs a role with the module.
        if (!saved.has_quoter_access) toast.warning(`${name} ${NO_QUOTER_WARNING}`, { duration: Infinity });
        onDone();
      },
      onError: (failure) => setError(errorMessage(failure)),
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        {person ? (
          <p className="text-sm">
            <span className="font-medium">{person.user.name || person.user.email}</span>
            <span className="text-text-secondary"> · {person.user.email}</span>
          </p>
        ) : (
          <Field label="Persona" htmlFor={`${id}-email`} hint="Correo corporativo. Escribe el nombre para buscarla en el directorio." error={errors.email}>
            <EmployeeEmailField
              id={`${id}-email`}
              value={email}
              directory="public"
              onChange={(value) => {
                setEmail(value);
                if (errors.email) setErrors((state) => ({ ...state, email: undefined }));
              }}
              describedBy={errors.email ? `${id}-email-error` : `${id}-email-hint`}
            />
          </Field>
        )}

        <Field label="Clasificación" htmlFor={`${id}-classification`} error={errors.classification}>
          <Dropdown
            id={`${id}-classification`}
            value={classificationId}
            onValueChange={(value) => {
              setClassificationId(value);
              if (errors.classification) setErrors((state) => ({ ...state, classification: undefined }));
            }}
            options={options.map((item) => ({ value: item.id, label: item.is_active ? item.name : `${item.name} (inactiva)` }))}
            placeholder={classifications.isPending ? "Cargando clasificaciones…" : "Elige la clasificación"}
            disabled={classifications.isPending}
            aria-describedby={errors.classification ? `${id}-classification-error` : undefined}
          />
        </Field>
        {classifications.isError && <p role="alert" className="text-[13px] text-danger">{errorMessage(classifications.error)}</p>}
        {chosen && (
          <div className="rounded-md border border-border bg-canvas-subtle px-3 py-2 text-[13px]">
            <p className="font-medium">{LEVEL_LABELS[chosen.access_level]}</p>
            <p className="text-text-secondary">{LEVEL_HINTS[chosen.access_level]}</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Desde" htmlFor={`${id}-from`} error={errors.from}>
            <DatePicker id={`${id}-from`} value={from} onChange={setFrom} aria-invalid={errors.from ? true : undefined} />
          </Field>
          <Field label="Hasta" htmlFor={`${id}-until`} optional error={errors.until}>
            <DatePicker
              id={`${id}-until`}
              value={until}
              onChange={(value) => {
                setUntil(value);
                if (errors.until) setErrors((state) => ({ ...state, until: undefined }));
              }}
              min={from || undefined}
              clearable
              placeholder="Sin fecha de fin"
              aria-invalid={errors.until ? true : undefined}
            />
          </Field>
        </div>

        <Field label="Nota" htmlFor={`${id}-note`} optional>
          <Textarea id={`${id}-note`} rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>

        {person && !person.has_quoter_access && (
          <Alert severity="warning">
            {person.user.name || person.user.email} {NO_QUOTER_WARNING}
          </Alert>
        )}
      </fieldset>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {person ? "Guardar cambios" : "Clasificar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
