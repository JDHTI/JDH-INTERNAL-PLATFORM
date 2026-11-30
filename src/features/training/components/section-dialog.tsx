"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";

import type { AreaRef, SectionAdmin, SectionInput, TrainingOptions } from "../types/training.types";

/**
 * A section (tramo) and who sees it: everyone in the route's areas, or only
 * the roles picked here. The roles offered are those of the audience areas.
 */
export default function SectionDialog({
  open,
  onOpenChange,
  section,
  audience,
  options,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  section: SectionAdmin | null;
  audience: AreaRef[];
  options: TrainingOptions | undefined;
  onSubmit: (input: SectionInput) => Promise<unknown>;
  isPending: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
      title={section ? "Editar tramo" : "Nuevo tramo"}
      description="Un tramo agrupa los pasos de un tema o de un grupo de cargos, como «Políticas del área» o «Almacenamiento»."
      isForm
    >
      {open && (
        <SectionForm
          key={section?.id ?? "new"}
          section={section}
          audience={audience}
          options={options}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          isPending={isPending}
        />
      )}
    </Dialog>
  );
}

function SectionForm({
  section,
  audience,
  options,
  onSubmit,
  onCancel,
  isPending,
}: {
  section: SectionAdmin | null;
  audience: AreaRef[];
  options: TrainingOptions | undefined;
  onSubmit: (input: SectionInput) => Promise<unknown>;
  onCancel: () => void;
  isPending: boolean;
}) {
  const id = useId();
  const [title, setTitle] = useState(section?.title ?? "");
  const [forEveryone, setForEveryone] = useState(section?.for_everyone ?? false);
  const [roleIds, setRoleIds] = useState<string[]>(section?.roles.map((role) => role.id) ?? []);
  const [errors, setErrors] = useState<{ title?: string; roles?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const audienceSlugs = new Set(audience.map((area) => area.slug));
  const areas = options?.areas.filter((area) => audienceSlugs.has(area.slug)) ?? [];

  const toggleRole = (roleId: string) =>
    setRoleIds((current) => (current.includes(roleId) ? current.filter((item) => item !== roleId) : [...current, roleId]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const found: typeof errors = {};
    if (!title.trim()) found.title = "Escribe el nombre del tramo.";
    if (!forEveryone && roleIds.length === 0) found.roles = "Elige al menos un rol, o marca el tramo para todos.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      await onSubmit({ title: title.trim(), for_everyone: forEveryone, role_ids: forEveryone ? [] : roleIds });
    } catch (failure) {
      setFormError(errorMessage(failure as Error));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={isPending} className="min-w-0 space-y-4">
        <Field label="Nombre" htmlFor={`${id}-title`} error={errors.title}>
          <Input
            id={`${id}-title`}
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${id}-title-error` : undefined}
            className="max-md:h-11"
          />
        </Field>

        <div className="flex items-start justify-between gap-4 rounded-md border border-border p-3">
          <div className="space-y-0.5">
            <p id={`${id}-everyone`} className="text-[13px] font-medium">
              Para todos
            </p>
            <p className="text-[13px] text-text-secondary">Lo ven todas las personas de las áreas de la ruta, sin importar su rol.</p>
          </div>
          <Switch checked={forEveryone} onCheckedChange={setForEveryone} aria-labelledby={`${id}-everyone`} />
        </div>

        {!forEveryone && (
          <fieldset className="min-w-0 space-y-3" aria-describedby={errors.roles ? `${id}-roles-error` : undefined}>
            <legend className="mb-1.5 text-[13px] font-medium">Roles que ven el tramo</legend>
            {!options && <p className="text-[13px] text-text-secondary">Cargando los roles…</p>}
            {options &&
              areas.map((area) => (
                <div key={area.slug} className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">{area.name}</p>
                  {area.roles.length === 0 ? (
                    <p className="text-[13px] text-text-secondary">
                      Esta área no tiene roles. TI los crea en Administración › Áreas y equipos.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {area.roles.map((role) => (
                        <ToggleChip key={role.id} active={roleIds.includes(role.id)} onClick={() => toggleRole(role.id)}>
                          {role.name}
                        </ToggleChip>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            {errors.roles && (
              <p id={`${id}-roles-error`} className="text-[13px] text-danger">
                {errors.roles}
              </p>
            )}
          </fieldset>
        )}
      </fieldset>

      <DialogError message={formError} />
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending} className="max-md:h-11">
          {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {section ? "Guardar" : "Agregar tramo"}
        </Button>
      </DialogFooter>
    </form>
  );
}
