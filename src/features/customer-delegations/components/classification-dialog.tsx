"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useSaveClassification } from "../hooks/use-customer-delegations";
import { LEVEL_HINTS, LEVEL_LABELS } from "../lib/format";
import type { AccessLevel, Classification } from "../types/customer-delegations.types";

const LEVELS: AccessLevel[] = ["assigned", "all"];

/** Creates a classification with its level, or renames and describes one; the level never changes. */
export default function ClassificationDialog({ target, onClose }: { target: Classification | "new" | null; onClose: () => void }) {
  const save = useSaveClassification();
  const editing = target !== null && target !== "new" ? target : null;
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      isForm
      title={editing ? `Editar «${editing.name}»` : "Nueva clasificación"}
    >
      {target !== null && <ClassificationForm key={editing?.id ?? "new"} current={editing} save={save} onDone={onClose} />}
    </Dialog>
  );
}

function ClassificationForm({
  current,
  save,
  onDone,
}: {
  current: Classification | null;
  save: ReturnType<typeof useSaveClassification>;
  onDone: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(current?.name ?? "");
  const [description, setDescription] = useState(current?.description ?? "");
  const [level, setLevel] = useState<AccessLevel | "">(current?.access_level ?? "");
  const [errors, setErrors] = useState<Partial<Record<"name" | "level", string>>>({});
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const found: typeof errors = {};
    const trimmed = name.trim();
    if (!trimmed) found.name = "Escribe el nombre de la clasificación.";
    if (!current && !level) found.level = "Elige qué clientes ve quien tenga esta clasificación.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const text = description.trim() || null;
    save.mutate(
      current
        ? { id: current.id, input: { name: trimmed, description: text } }
        : { id: null, input: { name: trimmed, description: text, access_level: level as AccessLevel } },
      {
        onSuccess: (saved) => {
          toast.success(current ? `«${saved.name}» quedó guardada.` : `Se creó la clasificación «${saved.name}».`);
          onDone();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        <Field label="Nombre" htmlFor={`${id}-name`} error={errors.name}>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={100}
            onChange={(event) => {
              setName(event.target.value);
              if (errors.name) setErrors((state) => ({ ...state, name: undefined }));
            }}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${id}-name-error` : undefined}
          />
        </Field>
        <Field label="Descripción" htmlFor={`${id}-description`} optional>
          <Textarea id={`${id}-description`} rows={2} maxLength={300} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>

        {current ? (
          <div className="rounded-md border border-border bg-canvas-subtle px-3 py-2 text-[13px]">
            <p className="font-medium">{LEVEL_LABELS[current.access_level]}</p>
            <p className="text-text-secondary">El nivel se fija al crear la clasificación y no se cambia.</p>
          </div>
        ) : (
          <fieldset className="space-y-1.5" aria-describedby={errors.level ? `${id}-level-error` : `${id}-level-hint`}>
            <legend className="text-[13px] font-medium">Qué clientes ve</legend>
            <div className="grid gap-2">
              {LEVELS.map((option) => {
                const checked = level === option;
                return (
                  <label
                    key={option}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2",
                      checked ? "border-primary bg-primary-subtle" : "border-border-control hover:bg-canvas-subtle"
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-level`}
                      value={option}
                      checked={checked}
                      onChange={() => {
                        setLevel(option);
                        if (errors.level) setErrors((state) => ({ ...state, level: undefined }));
                      }}
                      className="mt-1 size-4 shrink-0 accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{LEVEL_LABELS[option]}</span>
                      <span className="block text-[13px] text-text-secondary">{LEVEL_HINTS[option]}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.level ? (
              <p id={`${id}-level-error`} className="text-[13px] text-danger">
                {errors.level}
              </p>
            ) : (
              <p id={`${id}-level-hint`} className="text-[13px] text-text-secondary">
                No se cambia después de crear la clasificación.
              </p>
            )}
          </fieldset>
        )}
      </fieldset>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {current ? "Guardar cambios" : "Crear clasificación"}
        </Button>
      </DialogFooter>
    </form>
  );
}
