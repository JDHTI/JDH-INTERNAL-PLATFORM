"use client";

import { useId, useState } from "react";
import { CalendarClock, Check, CloudOff, History, Loader2, RefreshCw, UserRoundCheck, X } from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dialog, DialogBody } from "@/shared/components/ui/dialog";
import { Switch } from "@/shared/components/ui/switch";
import { errorMessage } from "@/shared/lib/api-client";

import { useDelegationHistory, useEndDelegation, useSellerDelegations, useUpdateDelegation } from "../hooks/use-customer-delegations";
import {
  DELEGATION_STATUS,
  LEVEL_LABELS,
  PERSON_STATUS,
  actionLabel,
  describeEvent,
  formatDay,
  formatMoment,
  formatRange,
  sellerLabel,
  sortDelegations,
} from "../lib/format";
import { HISTORY_PAGE_SIZE, type ClassifiedUser, type SellerDelegation } from "../types/customer-delegations.types";
import AssignSellersDialog from "./assign-sellers-dialog";
import ConfirmEndDialog from "./confirm-end-dialog";

/**
 * One person: their classification, every seller assignment with its status, and the history of
 * changes. Whoever manages the module moves an end date or ends an assignment here.
 */
export default function PersonDetailDialog({
  person,
  canManage,
  onClose,
}: {
  person: ClassifiedUser | null;
  canManage: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={person !== null}
      onOpenChange={(open) => !open && onClose()}
      wide
      pinned
      title={person ? person.user.name || person.user.email : "Persona clasificada"}
      description={person?.user.email}
    >
      {person && <PersonDetail key={person.id} person={person} canManage={canManage} />}
    </Dialog>
  );
}

function PersonDetail({ person, canManage }: { person: ClassifiedUser; canManage: boolean }) {
  const [includeEnded, setIncludeEnded] = useState(false);
  const delegations = useSellerDelegations(person.user.id, includeEnded);
  const [assigning, setAssigning] = useState(false);
  const [ending, setEnding] = useState<SellerDelegation | null>(null);
  const state = PERSON_STATUS[person.status];
  const switchId = useId();
  const items = sortDelegations(delegations.data ?? []);

  return (
    <DialogBody className="space-y-6 pb-6">
      <section aria-labelledby={`${switchId}-classification`} className="space-y-1 rounded-md border border-border p-3 text-sm">
        <h3 id={`${switchId}-classification`} className="flex flex-wrap items-center gap-2 font-semibold">
          {person.classification.name}
          <Badge tone={state.tone}>{state.label}</Badge>
          {!person.user.is_active && <Badge tone="danger">Inactiva</Badge>}
        </h3>
        <p>{LEVEL_LABELS[person.classification.access_level]}</p>
        <p className="text-text-secondary">{formatRange(person.valid_from, person.valid_until)}</p>
        {person.note && <p className="text-text-secondary">Nota: {person.note}</p>}
        <p className="text-xs text-text-secondary">
          Clasificó {person.created_by_name} · {formatMoment(person.created_at)}
        </p>
        {!person.has_quoter_access && (
          <p className="pt-1 text-[13px] text-warning">
            Ningún rol suyo le da el Cotizador ni Actualización de listas: la clasificación no le sirve hasta que lo tenga.
          </p>
        )}
      </section>

      <section aria-labelledby={`${switchId}-sellers`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`${switchId}-sellers`} className="font-semibold">
            Vendedores asignados
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 text-[13px] text-text-secondary">
              <Switch checked={includeEnded} onCheckedChange={setIncludeEnded} aria-labelledby={`${switchId}-ended`} />
              <span id={`${switchId}-ended`}>Ver vencidas y terminadas</span>
            </span>
            {canManage && (
              <Button size="sm" variant="outline" onClick={() => setAssigning(true)} className="max-md:h-11">
                <UserRoundCheck aria-hidden="true" /> Asignar vendedores
              </Button>
            )}
          </div>
        </div>
        {delegations.isPending ? (
          <TableSkeleton rows={3} label="Cargando los vendedores asignados" />
        ) : delegations.isError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3 text-sm">
            <CloudOff className="size-4 text-danger" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-danger">{errorMessage(delegations.error)}</span>
            <Button size="sm" variant="outline" onClick={() => void delegations.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-text-secondary">
            {includeEnded ? "Nunca ha tenido vendedores asignados." : "No tiene vendedores asignados vigentes ni programados."}
            {person.classification.access_level === "all" && " Con su clasificación ve todos los clientes en el cotizador; en Actualización de listas solo los de los vendedores que se le asignen."}
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {items.map((delegation) => (
              <DelegationRow key={delegation.id} delegation={delegation} canManage={canManage} onEnd={() => setEnding(delegation)} />
            ))}
          </ul>
        )}
      </section>

      <HistorySection userId={person.user.id} />

      <AssignSellersDialog person={assigning ? person : null} onClose={() => setAssigning(false)} />
      <EndDelegationDialog person={person} delegation={ending} onClose={() => setEnding(null)} />
    </DialogBody>
  );
}

/** An assignment in force or scheduled can have its end moved or be ended; the past ones only read. */
function DelegationRow({ delegation, canManage, onEnd }: { delegation: SellerDelegation; canManage: boolean; onEnd: () => void }) {
  const status = DELEGATION_STATUS[delegation.status];
  const open = delegation.status === "vigente" || delegation.status === "programada";
  const [editing, setEditing] = useState(false);
  return (
    <li className="space-y-2 px-3 py-2.5 text-sm">
      {/* Phones stack the seller over the dates; from sm they share a row. */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
        <div className="min-w-0 sm:flex-1">
          <p className="font-medium">{sellerLabel(delegation)}</p>
          <p className="text-xs text-text-secondary">
            {[delegation.seller_team, delegation.reason && `Motivo: ${delegation.reason}`].filter(Boolean).join(" · ") || "Sin motivo"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="whitespace-nowrap tabular-nums">
            {formatDay(delegation.valid_from)} – {formatDay(delegation.valid_until)}
          </span>
          <Badge tone={status.tone}>{status.label}</Badge>
          {canManage && open && !editing && (
            <span className="inline-flex gap-1">
              <Button variant="ghost" size="icon-sm" onClick={() => setEditing(true)} aria-label={`Cambiar la fecha de fin de ${delegation.seller_name}`} title="Cambiar la fecha de fin" className="max-md:size-11">
                <CalendarClock aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="sm" onClick={onEnd} className="max-md:h-11">
                Terminar
              </Button>
            </span>
          )}
        </div>
      </div>
      {editing && <EndDateEditor delegation={delegation} onDone={() => setEditing(false)} />}
      <p className="text-xs text-text-secondary">
        Asignó {delegation.created_by_name} · {formatMoment(delegation.created_at)}
        {delegation.ended_at && ` · Terminó ${delegation.ended_by_name ?? ""} · ${formatMoment(delegation.ended_at)}`}
      </p>
    </li>
  );
}

/** Extends or shortens the assignment: the end date moves, the start stays. */
function EndDateEditor({ delegation, onDone }: { delegation: SellerDelegation; onDone: () => void }) {
  const id = useId();
  const update = useUpdateDelegation();
  const [until, setUntil] = useState(delegation.valid_until);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    setError(null);
    if (!until) {
      setError("Escribe la nueva fecha de fin.");
      return;
    }
    if (until < delegation.valid_from) {
      setError("La fecha de fin no puede ser anterior a la de inicio.");
      return;
    }
    if (until === delegation.valid_until) {
      onDone();
      return;
    }
    update.mutate(
      { id: delegation.id, patch: { valid_until: until } },
      {
        onSuccess: (saved) => {
          toast.success(`La asignación de ${saved.seller_name} ahora va hasta el ${formatDay(saved.valid_until)}.`);
          onDone();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <div className="space-y-1.5 rounded-md bg-canvas-subtle p-2">
      <label htmlFor={`${id}-until`} className="block text-[13px] font-medium">
        Nueva fecha de fin
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <DatePicker
          id={`${id}-until`}
          value={until}
          onChange={setUntil}
          min={delegation.valid_from}
          disabled={update.isPending}
          className="w-44"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <Button size="sm" onClick={save} disabled={update.isPending} className="max-md:h-11">
          {update.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />} Guardar fecha
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone} disabled={update.isPending} className="max-md:h-11">
          <X aria-hidden="true" /> Cancelar
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function EndDelegationDialog({
  person,
  delegation,
  onClose,
}: {
  person: ClassifiedUser;
  delegation: SellerDelegation | null;
  onClose: () => void;
}) {
  const end = useEndDelegation();
  const [error, setError] = useState<string | null>(null);
  const name = person.user.name || person.user.email;
  const close = () => {
    setError(null);
    onClose();
  };
  return (
    <ConfirmEndDialog
      open={delegation !== null}
      onOpenChange={(open) => !open && close()}
      title={delegation ? `¿Terminar la asignación de ${delegation.seller_name}?` : "¿Terminar la asignación?"}
      confirmLabel="Terminar asignación"
      isPending={end.isPending}
      error={error}
      onConfirm={() =>
        delegation &&
        end.mutate(delegation.id, {
          onSuccess: () => {
            toast.success(`${name} ya no ve los clientes de ${delegation.seller_name}.`);
            close();
          },
          onError: (failure) => setError(errorMessage(failure)),
        })
      }
    >
      {delegation &&
        `Desde ahora ${name} deja de ver los clientes de ${sellerLabel(delegation)} en el Cotizador y en Actualización de listas. ` +
          `Lo que tenía en curso para esos clientes pasa a ${delegation.seller_name} y le queda en solo lectura. Lo que espera validación sigue su curso en BI.`}
    </ConfirmEndDialog>
  );
}

function HistorySection({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const history = useDelegationHistory(userId, page);
  const headingId = useId();
  const items = history.data?.items ?? [];
  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h3 id={headingId} className="flex items-center gap-2 font-semibold">
        <History className="size-4 text-text-secondary" aria-hidden="true" /> Bitácora
      </h3>
      {history.isPending ? (
        <TableSkeleton rows={3} label="Cargando la bitácora" />
      ) : history.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3 text-sm">
          <span className="min-w-0 flex-1 text-danger">{errorMessage(history.error)}</span>
          <Button size="sm" variant="outline" onClick={() => void history.refetch()}>
            <RefreshCw aria-hidden="true" /> Reintentar
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-text-secondary">Sin cambios registrados.</p>
      ) : (
        <>
          <ol className="divide-y divide-border rounded-md border border-border">
            {items.map((event, index) => {
              const detail = describeEvent(event);
              return (
                <li key={`${event.at}-${index}`} className="px-3 py-2 text-sm">
                  <p>
                    <span className="font-medium">{actionLabel(event.action)}</span>
                    {detail && <span className="text-text-secondary"> · {detail}</span>}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {event.by_name} · <span className="tabular-nums">{formatMoment(event.at)}</span>
                  </p>
                </li>
              );
            })}
          </ol>
          <Pager page={page} size={HISTORY_PAGE_SIZE} total={history.data.total} count={items.length} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
