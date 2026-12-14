"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { adminKeys, useActiveUsers, useAdminAreas, useUserAreas } from "@/features/admin/hooks/use-admin-data";
import { setUserDefaultArea } from "@/features/admin/services/admin.service";
import type { AdminUserDto } from "@/features/admin/types/admin.types";
import { isPlatformAdmin, roleLabel } from "@/features/session/types/session.types";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { SearchInput } from "@/shared/components/ui/search-input";
import { ADMIN_PATH } from "@/shared/config/areas.config";
import { errorMessage } from "@/shared/lib/api-client";
import { foldText } from "@/shared/lib/utils";

const PAGE_SIZE = 100;

/**
 * TI · Usuarios: the people with access to the platform, and the area DATTA GO
 * opens on for each of them. `/workspace` sends everyone to that area; without
 * one, to the first area they belong to.
 */
export default function UsersAdmin() {
  const [offset, setOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<AdminUserDto | null>(null);
  const usersQuery = useActiveUsers(offset);
  const users = usersQuery.data?.items;
  const total = usersQuery.data?.total ?? 0;

  // The API has no search: this filters the 100 people already loaded.
  const visible = useMemo(() => {
    const needle = foldText(query);
    if (!users || !needle) return users ?? [];
    return users.filter((user) => foldText(`${user.name} ${user.email ?? ""}`).includes(needle));
  }, [users, query]);

  if (usersQuery.isPending) {
    return <div className="h-40 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando usuarios habilitados" />;
  }

  if (usersQuery.error) {
    return (
      <div className="space-y-3 rounded-lg border border-danger p-4" role="alert">
        <p className="font-medium">No se pudieron cargar los usuarios.</p>
        <p className="text-sm text-text-secondary">{errorMessage(usersQuery.error)}</p>
        <Button variant="outline" onClick={() => usersQuery.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (!users || users.length === 0) {
    return (
      <div className="space-y-2 rounded-lg border border-border p-6">
        <h2 className="font-semibold">No hay usuarios habilitados</h2>
        <p className="text-sm text-text-secondary">
          Aparecen aquí cuando entran a la plataforma por primera vez o cuando la sincronización con
          Microsoft Entra los crea.
        </p>
      </div>
    );
  }

  const paged = total > PAGE_SIZE;

  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-semibold">Usuarios habilitados</h2>
          <p className="max-w-[70ch] text-sm text-text-secondary">
            El área predeterminada es la que cada persona ve al entrar a DATTA GO. Sin una, entra a
            la primera de sus áreas.
          </p>
        </div>
        <div className="flex gap-2">
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={paged ? "Filtrar esta página" : "Buscar por nombre o correo"}
            aria-label={paged ? "Filtrar esta página por nombre o correo" : "Buscar por nombre o correo"}
            wrapperClassName="w-full sm:w-64"
          />
          <Button variant="outline" size="sm" onClick={() => usersQuery.refetch()} className="max-md:h-11 shrink-0">
            <RefreshCw aria-hidden="true" /> Actualizar
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="bg-canvas-subtle text-xs text-text-secondary">
            <tr>
              <th className="px-3 py-2 font-medium">Usuario</th>
              <th className="px-3 py-2 font-medium">Cargo</th>
              <th className="px-3 py-2 font-medium">Rol global</th>
              <th className="px-3 py-2 font-medium">Área predeterminada</th>
              <th className="px-3 py-2 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((user) => (
              <tr key={user.id}>
                <td className="px-3 py-2">
                  <span className="block font-medium">{user.name}</span>
                  <span className="block text-xs text-text-secondary">{user.email ?? "Sin correo"}</span>
                </td>
                <td className="px-3 py-2 text-text-secondary">{user.job_title ?? "Sin cargo"}</td>
                <td className="px-3 py-2">{roleLabel(user.role)}</td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1">
                    <span className={user.area_name ? "min-w-0 flex-1" : "min-w-0 flex-1 text-text-secondary"}>
                      {user.area_name ?? "Sin definir"}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setEditing(user)}
                      aria-label={`Cambiar el área predeterminada de ${user.name}`}
                      title="Cambiar área predeterminada"
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                  </span>
                </td>
                <td className="px-3 py-2">
                  <span className="rounded-full bg-success-surface px-2 py-1 text-xs text-success">Activo</span>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-text-secondary">
                  Nadie {paged ? "en esta página " : ""}coincide con «{query.trim()}».
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-text-secondary">
        <span>
          {offset + 1}–{Math.min(offset + users.length, total)} de {total}
        </span>
        <span className="flex gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))}
            disabled={offset === 0}
            aria-label="Página anterior"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setOffset((value) => value + PAGE_SIZE)}
            disabled={offset + users.length >= total}
            aria-label="Página siguiente"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </span>
      </div>

      {editing && <DefaultAreaDialog user={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

/** "" in the form state: no default area, DATTA GO picks the first one. */
const NO_AREA = "";

interface AreaOption {
  id: string;
  name: string;
  /** The person's place in the area; none for admins and moderators, who are not members. */
  detail?: string;
}

/**
 * Picks the area DATTA GO opens on for one person. Only areas they can open are
 * offered: the ones they belong to or answer for, or every area for admins and
 * moderators, who see them all.
 */
function DefaultAreaDialog({ user, onClose }: { user: AdminUserDto; onClose: () => void }) {
  const id = useId();
  const queryClient = useQueryClient();
  const seesEveryArea = isPlatformAdmin(user.role) || user.role === "moderator";
  const memberships = useUserAreas(seesEveryArea ? undefined : user.id);
  const allAreas = useAdminAreas(seesEveryArea);
  const source = seesEveryArea ? allAreas : memberships;

  const options: AreaOption[] | undefined = seesEveryArea
    ? allAreas.data?.map((area) => ({ id: area.id, name: area.name }))
    : memberships.data?.areas.map((area) => ({
        id: area.area_id,
        name: area.name,
        detail: [area.is_responsible && "Responsable", area.role?.name].filter(Boolean).join(" · ") || "Miembro",
      }));

  const [choice, setChoice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The stored area may no longer be one the person can open: the column does not grant access.
  const storedIsValid = options?.some((option) => option.id === user.area_id) ?? false;
  const selected = choice ?? (storedIsValid ? (user.area_id ?? NO_AREA) : NO_AREA);
  const unchanged = selected === (user.area_id ?? NO_AREA);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await setUserDefaultArea(user.id, selected || null);
      await queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      toast.success(
        updated.area_name
          ? `${user.name} entrará a DATTA GO por ${updated.area_name}.`
          : `${user.name} entrará a DATTA GO por la primera de sus áreas.`
      );
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const radio = "mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  const option = "flex gap-3 rounded-lg border border-border p-3 text-sm has-[:checked]:border-primary";

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Área predeterminada"
      description={`La que ${user.name} ve al entrar a DATTA GO. Puede cambiar a sus otras áreas desde la barra lateral.`}
      isForm
      narrow
    >
      {source.isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Cargando las áreas de la persona">
          <div className="h-14 animate-pulse rounded-lg bg-canvas-subtle" />
          <div className="h-14 animate-pulse rounded-lg bg-canvas-subtle" />
        </div>
      ) : source.error ? (
        <div className="space-y-3" role="alert">
          <p className="text-sm text-danger">No se pudieron cargar sus áreas. {errorMessage(source.error)}</p>
          <Button variant="outline" onClick={() => source.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : !options || options.length === 0 ? (
        <div className="space-y-3 text-sm">
          <p>
            {user.name} aún no participa en ninguna área, así que no hay una que elegir. Agrégala a un
            área desde Áreas y equipos.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cerrar
            </Button>
            <Link href={`${ADMIN_PATH}/areas`} className={buttonVariants()}>
              Ir a Áreas y equipos
            </Link>
          </DialogFooter>
        </div>
      ) : (
        <form onSubmit={save}>
          {user.area_id && !storedIsValid && (
            <p className="mb-3 rounded-md bg-canvas-subtle px-3 py-2 text-sm">
              Tenía {user.area_name ?? "un área"} como predeterminada, pero ya no es una de sus áreas.
            </p>
          )}
          {seesEveryArea && (
            <p className="mb-3 text-sm text-text-secondary">
              Como {roleLabel(user.role).toLowerCase()}, ve todas las áreas aunque no sea miembro de
              ninguna.
            </p>
          )}
          <fieldset className="space-y-2" disabled={saving}>
            <legend className="sr-only">Área predeterminada de {user.name}</legend>
            {options.map((area) => (
              <label key={area.id} className={option}>
                <input
                  type="radio"
                  name={`${id}-area`}
                  checked={selected === area.id}
                  onChange={() => setChoice(area.id)}
                  className={radio}
                />
                <span>
                  <span className="block font-medium">{area.name}</span>
                  {area.detail && <span className="text-text-secondary">{area.detail}</span>}
                </span>
              </label>
            ))}
            <label className={option}>
              <input
                type="radio"
                name={`${id}-area`}
                checked={selected === NO_AREA}
                onChange={() => setChoice(NO_AREA)}
                className={radio}
              />
              <span>
                <span className="block font-medium">Sin definir</span>
                <span className="text-text-secondary">
                  {seesEveryArea
                    ? "Entra a la primera área de la que sea miembro o, si no es miembro de ninguna, a la primera de la lista."
                    : options.length === 1
                      ? `Entra a ${options[0]!.name}, su única área.`
                      : "Entra a la primera de sus áreas, en el orden de la lista de áreas."}
                </span>
              </span>
            </label>
          </fieldset>
          <DialogError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || unchanged}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
