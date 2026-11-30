"use client";

import { useId, useState } from "react";
import { Loader2, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { PersonSelect, personLabel, usePersonSearchState } from "@/shared/components/ui/person-select";
import { errorMessage } from "@/shared/lib/api-client";

import { useAddAssignees, useAssignees, usePeopleSearch, useRemoveAssignee } from "../hooks/use-training";
import { formatDay } from "../lib/format";
import type { TrainingScope } from "../lib/scope";
import type { Assignee, TrainingPerson } from "../types/training.types";
import { LoadError } from "./training-screen";

/**
 * People who get the route one by one, besides the audience areas: someone
 * from another area who also needs it, or a QA user. They see every section,
 * since they have no role in the route's areas to filter by.
 */
export default function RouteAssignees({
  scope,
  routeId,
  published,
}: {
  scope: TrainingScope;
  routeId: string;
  published: boolean;
}) {
  const id = useId();
  const assignees = useAssignees(scope, routeId);
  const add = useAddAssignees(scope, routeId);
  const remove = useRemoveAssignee(scope, routeId);
  const search = usePersonSearchState();
  const people = usePeopleSearch(scope, search.q, search.enabled);
  const [removing, setRemoving] = useState<Assignee | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  if (assignees.isPending) {
    return <div className="h-48 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las personas asignadas" />;
  }
  if (assignees.isError) {
    return <LoadError error={assignees.error} onRetry={() => void assignees.refetch()} subject="las personas asignadas" />;
  }

  const list = assignees.data;
  const taken = new Set(list.map((person) => person.user_id));
  const results = (people.data ?? []).filter((person) => !taken.has(person.id));

  const assign = (person: TrainingPerson | null) => {
    if (!person) return;
    add.mutate([person.id], {
      onSuccess: () => toast.success(`Ruta asignada a ${personLabel(person)}.`),
      onError: (failure) => toast.error(errorMessage(failure)),
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={id} className="block text-[13px] font-medium">
          Asignar a una persona
        </label>
        <div className="flex max-w-md items-center gap-2">
          <div className="min-w-0 flex-1">
            <PersonSelect<TrainingPerson>
              id={id}
              value={null}
              onChange={assign}
              results={results}
              isFetching={people.isFetching}
              onQueryChange={search.onQueryChange}
              onOpenChange={search.onOpenChange}
              placeholder="Busca por nombre o correo"
              clearLabel="Quitar persona"
              popupLabel="Buscar persona de la plataforma"
              disabled={add.isPending}
            />
          </div>
          {add.isPending && <Loader2 className="size-4 animate-spin text-text-secondary" aria-label="Asignando" />}
        </div>
        <p className="text-[13px] text-text-secondary">
          Ve todos los tramos de la ruta, aunque no sea de las áreas que la siguen.
          {!published && " La verá cuando la ruta esté publicada."}
        </p>
      </div>

      {list.length === 0 ? (
        <StatePanel icon={Users} title="Nadie tiene la ruta asignada directamente">
          Por ahora la siguen solo las personas de sus áreas, según su rol.
        </StatePanel>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {list.map((person) => (
            <li key={person.user_id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <UserPlus className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{person.name}</p>
                <p className="truncate text-[13px] text-text-secondary">
                  {person.email} · asignada por {person.assigned_by} el {formatDay(person.assigned_at)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setRemoving(person)}
                aria-label={`Quitar la ruta a ${person.name}`}
                className="max-md:size-11"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDeleteDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) {
            setRemoving(null);
            setRemoveError(null);
          }
        }}
        title={removing ? `¿Quitarle la ruta a ${removing.name}?` : "Quitar la ruta"}
        confirmLabel="Quitar"
        onConfirm={() =>
          removing &&
          remove.mutate(removing.user_id, {
            onSuccess: () => {
              toast.success(`Se quitó la ruta a ${removing.name}.`);
              setRemoving(null);
              setRemoveError(null);
            },
            onError: (failure) => setRemoveError(errorMessage(failure)),
          })
        }
        isPending={remove.isPending}
        error={removeError}
      >
        Lo que ya leyó y las evaluaciones que presentó quedan en el registro. Si es de un área que sigue la ruta, la conserva con
        los tramos de su rol.
      </ConfirmDeleteDialog>
    </div>
  );
}
