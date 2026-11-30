"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";

import type { TrainingScope } from "../lib/scope";
import type { NewRouteInput, RouteAdmin, TrainingOptions } from "../types/training.types";

/**
 * The route's name, what it is for, and which areas follow it. The owner area
 * is always in the audience (the API adds it), so its chip cannot be pressed.
 * Inside an area the owner is that area; «Gestión de formación» picks it when
 * creating, and it never changes afterwards.
 */
export default function RouteFormDialog({
  open,
  onOpenChange,
  scope,
  route,
  options,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: TrainingScope;
  route: RouteAdmin | null;
  options: TrainingOptions | undefined;
  onSubmit: (input: NewRouteInput) => Promise<unknown>;
  isPending: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
      title={route ? "Datos de la ruta" : "Nueva ruta"}
      description="La ruta la siguen las personas de las áreas elegidas, según su rol, y las que se le asignen directamente."
      isForm
    >
      {open && (
        <RouteForm
          key={route?.id ?? "new"}
          scope={scope}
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

function initialOwner(scope: TrainingScope, route: RouteAdmin | null): string {
  if (route) return route.owner_area?.slug ?? "";
  return scope.kind === "area" ? scope.area : "";
}

function RouteForm({
  scope,
  route,
  options,
  onSubmit,
  onCancel,
  isPending,
}: {
  scope: TrainingScope;
  route: RouteAdmin | null;
  options: TrainingOptions | undefined;
  onSubmit: (input: NewRouteInput) => Promise<unknown>;
  onCancel: () => void;
  isPending: boolean;
}) {
  const id = useId();
  const picksOwner = scope.kind === "global" && route === null;
  const [owner, setOwner] = useState(() => initialOwner(scope, route));
  const [title, setTitle] = useState(route?.title ?? "");
  const [description, setDescription] = useState(route?.description ?? "");
  const [audience, setAudience] = useState<string[]>(() => route?.audience.map((item) => item.slug) ?? []);
  const [errors, setErrors] = useState<{ title?: string; owner?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  // The owner always follows its own route.
  const withOwner = owner && !audience.includes(owner) ? [owner, ...audience] : audience;

  const toggle = (slug: string) =>
    setAudience((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const found: typeof errors = {};
    if (!title.trim()) found.title = "Escribe el nombre de la ruta.";
    if (picksOwner && !owner) found.owner = "Elige el área dueña.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      await onSubmit({
        owner_area_slug: owner,
        title: title.trim(),
        description: description.trim() || null,
        audience_area_slugs: withOwner,
      });
    } catch (failure) {
      setFormError(errorMessage(failure as Error));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={isPending} className="min-w-0 space-y-4">
        {picksOwner && (
          <Field
            label="Área dueña"
            htmlFor={`${id}-owner`}
            error={errors.owner}
            hint="La que la edita. Los pasos enlazan documentos de su gestor documental."
          >
            <Dropdown
              id={`${id}-owner`}
              options={(options?.areas ?? []).map((area) => ({ value: area.slug, label: area.name }))}
              value={owner}
              onValueChange={setOwner}
              placeholder={options ? "Elige un área" : "Cargando las áreas…"}
              searchable
              searchPlaceholder="Buscar área"
            />
          </Field>
        )}
        <Field label="Nombre" htmlFor={`${id}-title`} error={errors.title}>
          <Input
            id={`${id}-title`}
            value={title}
            maxLength={150}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${id}-title-error` : undefined}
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
                  active={withOwner.includes(option.slug)}
                  onClick={() => toggle(option.slug)}
                  disabled={option.slug === owner}
                  title={option.slug === owner ? "El área dueña siempre sigue su ruta." : undefined}
                >
                  {option.name}
                </ToggleChip>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-text-secondary">Cargando las áreas…</p>
          )}
          <p className="text-[13px] text-text-secondary">Quitar un área le quita sus roles a todos los tramos.</p>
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
