"use client";

import { useState } from "react";
import { CloudOff, Pencil, Plus, Power, PowerOff, RefreshCw, Tags } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";

import { useClassifications, useSaveClassification } from "../hooks/use-customer-delegations";
import { LEVEL_LABELS, formatCount } from "../lib/format";
import type { Classification } from "../types/customer-delegations.types";
import ClassificationDialog from "./classification-dialog";
import ConfirmEndDialog from "./confirm-end-dialog";

/**
 * The classifications people are given. Each one fixes its level when it is created; after that
 * it can be renamed, described, and switched off or on. Switched off, it is no longer offered.
 */
export default function ClassificationsTab({ canManage }: { canManage: boolean }) {
  const classifications = useClassifications(true);
  const save = useSaveClassification();
  const [editing, setEditing] = useState<Classification | "new" | null>(null);
  const [switchingOff, setSwitchingOff] = useState<Classification | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setActive = (item: Classification, isActive: boolean) =>
    save.mutate(
      { id: item.id, input: { is_active: isActive } },
      {
        onSuccess: (saved) => {
          toast.success(saved.is_active ? `«${saved.name}» está activa de nuevo.` : `«${saved.name}» quedó inactiva.`);
          setSwitchingOff(null);
          setError(null);
        },
        onError: (failure) => (isActive ? toast.error(errorMessage(failure), { duration: Infinity }) : setError(errorMessage(failure))),
      }
    );

  const items = classifications.data ?? [];

  return (
    <div className="space-y-3">
      {canManage && (
        <div className="flex">
          <Button onClick={() => setEditing("new")} className="max-md:h-11">
            <Plus aria-hidden="true" /> Nueva clasificación
          </Button>
        </div>
      )}

      {classifications.isPending ? (
        <TableSkeleton rows={3} label="Cargando las clasificaciones" />
      ) : classifications.isError ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron cargar las clasificaciones"
          action={
            <Button variant="outline" onClick={() => void classifications.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(classifications.error)}
        </StatePanel>
      ) : items.length === 0 ? (
        <StatePanel
          icon={Tags}
          title="Aún no hay clasificaciones"
          action={
            canManage ? (
              <Button onClick={() => setEditing("new")}>
                <Plus aria-hidden="true" /> Nueva clasificación
              </Button>
            ) : undefined
          }
        >
          Una clasificación dice qué clientes ve la persona: todos en el cotizador, o los de los vendedores que se le asignen.
        </StatePanel>
      ) : (
        <>
        <ul className="space-y-2 md:hidden">
          {items.map((item) => (
            <li key={item.id} className="space-y-1.5 rounded-lg border border-border bg-surface p-3 text-sm">
              <p className="font-medium">{item.name}</p>
              <p className="text-text-secondary">
                {LEVEL_LABELS[item.access_level]} · {formatCount(item.user_count)} {item.user_count === 1 ? "persona vigente" : "personas vigentes"}
              </p>
              <div className="flex items-center gap-2">
                <Badge tone={item.is_active ? "success" : "neutral"}>{item.is_active ? "Activa" : "Inactiva"}</Badge>
                {canManage && (
                  <span className="ml-auto">
                    <ClassificationActions item={item} disabled={save.isPending} onEdit={() => setEditing(item)} onSwitchOff={() => setSwitchingOff(item)} onSwitchOn={() => setActive(item, true)} />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <caption className="sr-only">Clasificaciones</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2">Nombre</th>
                <th scope="col" className="px-3 py-2">Nivel</th>
                <th scope="col" className="px-3 py-2 text-right">Personas vigentes</th>
                <th scope="col" className="px-3 py-2">Estado</th>
                {canManage && (
                  <th scope="col" className="w-[120px] px-3 py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="max-w-80 px-3 py-2">
                    <span className="block font-medium">{item.name}</span>
                    {item.description && <span className="block text-xs text-text-secondary">{item.description}</span>}
                  </td>
                  <td className="px-3 py-2">{LEVEL_LABELS[item.access_level]}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatCount(item.user_count)}</td>
                  <td className="px-3 py-2">
                    <Badge tone={item.is_active ? "success" : "neutral"}>{item.is_active ? "Activa" : "Inactiva"}</Badge>
                  </td>
                  {canManage && (
                    <td className="whitespace-nowrap px-2 py-1.5 text-right">
                      <ClassificationActions item={item} disabled={save.isPending} onEdit={() => setEditing(item)} onSwitchOff={() => setSwitchingOff(item)} onSwitchOn={() => setActive(item, true)} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      <ClassificationDialog target={editing} onClose={() => setEditing(null)} />
      <ConfirmEndDialog
        open={switchingOff !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSwitchingOff(null);
            setError(null);
          }
        }}
        title={`¿Desactivar «${switchingOff?.name ?? ""}»?`}
        confirmLabel="Desactivar"
        isPending={save.isPending}
        error={error}
        onConfirm={() => switchingOff && setActive(switchingOff, false)}
      >
        Deja de ofrecerse al clasificar a una persona. Se puede volver a activar.
        {switchingOff && switchingOff.user_count > 0 &&
          ` Hoy la ${switchingOff.user_count === 1 ? "tiene 1 persona" : `tienen ${formatCount(switchingOff.user_count)} personas`}.`}
      </ConfirmEndDialog>
    </div>
  );
}

function ClassificationActions({
  item,
  disabled,
  onEdit,
  onSwitchOff,
  onSwitchOn,
}: {
  item: Classification;
  disabled: boolean;
  onEdit: () => void;
  onSwitchOff: () => void;
  onSwitchOn: () => void;
}) {
  return (
    <span className="inline-flex gap-1">
      <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Editar ${item.name}`} title="Editar" className="max-md:size-11">
        <Pencil aria-hidden="true" />
      </Button>
      {item.is_active ? (
        <Button variant="ghost" size="icon-sm" onClick={onSwitchOff} aria-label={`Desactivar ${item.name}`} title="Desactivar" className="max-md:size-11">
          <PowerOff aria-hidden="true" />
        </Button>
      ) : (
        <Button variant="ghost" size="icon-sm" onClick={onSwitchOn} disabled={disabled} aria-label={`Activar ${item.name}`} title="Activar" className="max-md:size-11">
          <Power aria-hidden="true" />
        </Button>
      )}
    </span>
  );
}
