"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";

import type { RouteAdmin, RouteInput, TrainingOptions } from "../types/training.types";

/**
 * The route's name, what it is for, and which areas follow it. The owner area
 * is always in the audience: the API adds it, so its chip cannot be pressed.
 */
export default function RouteFormDialog({
  open,
  onOpenChange,
  area,
  route,
  options,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  area: string;
  route: RouteAdmin | null;
  options: TrainingOptions | undefined;
  onSubmit: (input: RouteInput) => Promise<unknown>;
  isPending: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
      title={route ? "Datos de la ruta" : "Nueva ruta"}
      description="La ruta la siguen las personas de las áreas elegidas. Qué tramo ve cada una depende de su rol en el área."
      isForm
    >
      {open && (
        <RouteForm
          key={route?.id ?? "new"}
          area={area}
          route={route}
          options={options}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          isPending={isPending}
        />
      )}
    </Dialog>
  );
}

function RouteForm({
  area,
  route,
  options,
  onSubmit,
  onCancel,
  isPending,
}: {
  area: string;
  route: RouteAdmin | null;
  options: TrainingOptions | undefined;
  onSubmit: (input: RouteInput) => Promise<unknown>;
  onCancel: () => void;
  isPending: boolean;
}) {
  const id = useId();
  const [title, setTitle] = useState(route?.title ?? "");
  const [description, setDescription] = useState(route?.description ?? "");
  const [audience, setAudience] = useState<string[]>(() => {
    const slugs = route?.audience.map((item) => item.slug) ?? [];
    return slugs.includes(area) ? slugs : [area, ...slugs];
  });
  const [titleError, setTitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const toggle = (slug: string) =>
    setAudience((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setTitleError("Escribe el nombre de la ruta.");
      return;
    }
    setTitleError(null);
    try {
      await onSubmit({ title: title.trim(), description: description.trim() || null, audience_area_slugs: audience });
    } catch (failure) {
      setFormError(errorMessage(failure as Error));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={isPending} className="min-w-0 space-y-4">
        <Field label="Nombre" htmlFor={`${id}-title`} error={titleError}>
          <Input
            id={`${id}-title`}
            value={title}
            maxLength={150}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? `${id}-title-error` : undefined}
            className="max-md:h-11"
          />
        </Field>
        <Field label="Para qué sirve" htmlFor={`${id}-description`} optional hint="La persona lo lee arriba de su ruta.">
          <Textarea
            id={`${id}-description`}
            rows={3}
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-describedby={`${id}-description-hint`}
          />
        </Field>
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-1.5 text-[13px] font-medium">Áreas que siguen la ruta</legend>
          {options ? (
            <div className="flex flex-wrap gap-2">
              {options.areas.map((option) => (
                <ToggleChip
                  key={option.slug}
                  active={audience.includes(option.slug)}
                  onClick={() => toggle(option.slug)}
                  disabled={option.slug === area}
                  title={option.slug === area ? "El área dueña siempre sigue su ruta." : undefined}
                >
                  {option.name}
                </ToggleChip>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-text-secondary">Cargando las áreas…</p>
          )}
          <p className="text-[13px] text-text-secondary">
            Quitar un área le quita sus roles a todos los tramos.
          </p>
        </fieldset>
      </fieldset>

      <DialogError message={formError} />
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending} className="max-md:h-11">
          {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {route ? "Guardar" : "Crear ruta"}
        </Button>
      </DialogFooter>
    </form>
  );
}
