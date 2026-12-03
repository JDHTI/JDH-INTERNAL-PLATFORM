"use client";

import { useId, useState } from "react";
import { Loader2, Pencil, RotateCw, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { PersonSelect, usePersonSearchState } from "@/shared/components/ui/person-select";
import { COMPANY_EMAIL_DOMAIN } from "@/shared/config/general.config";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import {
  usePeople,
  usePickupOrderRequests,
  useRequestPickupOrder,
  useRetryPickupOrderRequest,
} from "../hooks/use-pqrsf";
import { formatDate, formatDateTime } from "../lib/format";
import { pickupOrderText } from "../lib/pickup-order";
import type { Person, PickupOrderEmail, PqrsfCase } from "../types/pqrsf.types";
import { EditFollowUpDialog } from "./case-dialogs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOTE_LIMIT = 2000;

/** The API writes only to company mailboxes. */
function isCorporate(email: string | null | undefined): email is string {
  const value = (email ?? "").trim().toLowerCase();
  return EMAIL.test(value) && value.endsWith(`@${COMPANY_EMAIL_DOMAIN}`);
}

/** An API without #160 has no such route: say so instead of «Not Found». */
function requestError(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) {
    return "La plataforma todavía no puede pedir la orden de recogida por correo. Regístrala a mano mientras tanto.";
  }
  return errorMessage(error);
}

const REQUEST_STATUS: Record<PickupOrderEmail["status"], { label: string; className: string }> = {
  pending: { label: "Pendiente", className: "bg-canvas-subtle text-text-primary" },
  sent: { label: "Enviado", className: "bg-success-badge text-success" },
  failed: { label: "Falló", className: "bg-danger-badge text-danger" },
};

/**
 * The pickup order (OR) and the delivery date of the case. Any open case the
 * person can work can register them, with or without products or
 * classification (email and internal cases included). Without an OR number,
 * it can also be asked of the sales executive by email; the answer «OR:
 * número» lands on the case by itself and shows up with the case's polling.
 */
export default function CasePickupOrder({ item }: { item: PqrsfCase }) {
  const [dialog, setDialog] = useState<"edit" | "request" | null>(null);
  const canEdit = item.permissions.can_work && item.closed_at === null;
  const answer = item.classification?.pickup_order_requested ?? null;
  const number = item.classification?.pickup_order_number ?? null;
  const delivery = item.classification?.delivery_date ?? null;
  const hasFollowUp = Boolean(answer || delivery);
  const hasNumber = answer === "yes" && Boolean(number);
  const hasProducts = (item.products ?? []).length > 0;
  const isRelevant = canEdit || hasFollowUp || hasProducts;

  const requests = usePickupOrderRequests(item.id, isRelevant);
  const retry = useRetryPickupOrderRequest(item.id);
  // A failing list (an API without #160) is simply left out.
  const sent = requests.isSuccess
    ? [...requests.data].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
    : [];

  if (!isRelevant && sent.length === 0) return null;

  return (
    <section aria-labelledby="pickup-order-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="pickup-order-heading" className="text-base font-semibold">
          Orden de recogida y entrega
        </h2>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            {!hasNumber && (
              <Button
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => setDialog("request")}
              >
                <Send aria-hidden="true" />
                Pedir la OR al ejecutivo
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => setDialog("edit")}
              aria-label={`${hasFollowUp ? "Editar" : "Registrar"} orden de recogida y entrega`}
            >
              <Pencil aria-hidden="true" />
              {hasFollowUp ? "Editar" : "Registrar"}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
        {hasFollowUp ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[13px] text-text-secondary">Orden de recogida</dt>
              <dd className="break-words">
                {pickupOrderText(answer, number) || (
                  <span className="text-text-secondary">Sin dato</span>
                )}
              </dd>
            </div>
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[13px] text-text-secondary">Fecha de entrega</dt>
              <dd className="tabular">
                {delivery ? formatDate(delivery) : <span className="text-text-secondary">Sin dato</span>}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-text-secondary">
            Aún no se registra la orden de recogida ni la fecha de entrega.
            {canEdit && " Regístralas o pide la orden al ejecutivo comercial."}
          </p>
        )}

        {sent.length > 0 && (
          <div className="space-y-1.5 border-t border-border pt-3">
            <h3 className="text-[13px] font-medium">Pedida al ejecutivo</h3>
            <ul className="space-y-1.5">
              {sent.map((email) => {
                const status = REQUEST_STATUS[email.status];
                const when = email.sent_at ?? email.created_at;
                return (
                  <li key={email.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                    <span className={cn("rounded-sm px-1.5 py-0.5 font-medium", status.className)}>
                      {status.label}
                    </span>
                    <span className="min-w-0 break-all">{email.to}</span>
                    {when && (
                      <time dateTime={when} className="tabular text-text-secondary">
                        · {formatDateTime(when)}
                      </time>
                    )}
                    {email.status === "failed" && email.error && (
                      <span className="basis-full text-text-secondary">{email.error}</span>
                    )}
                    {email.status === "failed" && canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="max-md:h-11"
                        disabled={retry.isPending}
                        aria-label={`Reintentar el correo a ${email.to}`}
                        onClick={() =>
                          retry.mutate(email.id, {
                            onSuccess: () => toast.success("El correo volvió a la cola de envío."),
                            onError: (error) => toast.error(requestError(error)),
                          })
                        }
                      >
                        <RotateCw aria-hidden="true" />
                        Reintentar
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
            {!hasNumber && (
              <p className="text-[13px] text-text-secondary">
                Cuando el ejecutivo responda con «OR: número», la orden aparece aquí.
              </p>
            )}
          </div>
        )}
      </div>

      {dialog === "edit" && (
        <EditFollowUpDialog item={item} onOpenChange={(open) => !open && setDialog(null)} />
      )}
      {dialog === "request" && (
        <PickupOrderRequestDialog item={item} onClose={() => setDialog(null)} />
      )}
    </section>
  );
}

/**
 * Emails the sales executive from pqrsf@ for the pickup order, with the case
 * data. «Para» starts with the case's executive when their address is a company
 * one; otherwise it is typed or picked from the organization's people.
 */
function PickupOrderRequestDialog({ item, onClose }: { item: PqrsfCase; onClose: () => void }) {
  const id = useId();
  const send = useRequestPickupOrder(item.id);
  const executive = item.sales_executive;
  const executiveName = executive?.name ?? item.sales_executive_name;
  const executiveEmail = executive?.email ?? null;
  const [to, setTo] = useState(() => (isCorporate(executiveEmail) ? executiveEmail.trim().toLowerCase() : ""));
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const search = usePersonSearchState();
  const people = usePeople(search.q, search.enabled);
  const results = (people.data ?? []).filter((person) => isCorporate(person.email));

  const toHint = isCorporate(executiveEmail)
    ? `El ejecutivo comercial del caso${executiveName ? `, ${executiveName}` : ""}. Solo correos @${COMPANY_EMAIL_DOMAIN}.`
    : executiveEmail
      ? `El correo del ejecutivo del caso (${executiveEmail}) no es @${COMPANY_EMAIL_DOMAIN}: escribe o busca uno de JDH.`
      : `El caso no tiene el correo del ejecutivo: escríbelo o busca a la persona. Solo correos @${COMPANY_EMAIL_DOMAIN}.`;

  const close = () => {
    if (send.isPending) return;
    send.reset();
    onClose();
  };

  const submit = () => {
    const recipient = to.trim().toLowerCase();
    if (!isCorporate(recipient)) {
      setProblem(`Escribe un correo @${COMPANY_EMAIL_DOMAIN}.`);
      return;
    }
    setProblem(null);
    send.mutate(
      { to: recipient, note: note.trim() || null },
      {
        onSuccess: (result) => {
          toast.success(`Se pidió la orden de recogida a ${result.email.to}.`);
          send.reset();
          onClose();
        },
        onError: (error) => toast.error(requestError(error)),
      }
    );
  };

  return (
    <Dialog
      open
      isForm
      onOpenChange={(open) => !open && close()}
      title={`Pedir la orden de recogida de ${item.code}`}
      description={`Sale desde pqrsf@${COMPANY_EMAIL_DOMAIN} con el consecutivo en el asunto, el cliente, la sede, la novedad, la fecha de entrega y los productos con sus lotes.`}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label="Para" htmlFor={`${id}-to`} hint={problem ? undefined : toHint} error={problem}>
          <Input
            id={`${id}-to`}
            type="email"
            required
            autoComplete="off"
            value={to}
            maxLength={320}
            placeholder={`nombre@${COMPANY_EMAIL_DOMAIN}`}
            onChange={(event) => {
              setTo(event.target.value);
              setProblem(null);
            }}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${id}-to-error` : `${id}-to-hint`}
          />
        </Field>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-person`} className="block text-[13px] font-medium">
            Buscar a otra persona de JDH{" "}
            <span className="font-normal text-text-secondary">(opcional)</span>
          </label>
          <PersonSelect<Person>
            id={`${id}-person`}
            value={null}
            onChange={(person) => {
              if (person?.email) {
                setTo(person.email.toLowerCase());
                setProblem(null);
              }
            }}
            results={results}
            isFetching={people.isFetching}
            onQueryChange={search.onQueryChange}
            onOpenChange={search.onOpenChange}
            placeholder="Nombre o correo"
            clearLabel="Quitar persona"
            popupLabel="Buscar persona de la organización"
            emptyText={`Nadie con correo @${COMPANY_EMAIL_DOMAIN} coincide con esa búsqueda.`}
          />
        </div>
        <Field label="Nota para el ejecutivo" htmlFor={`${id}-note`} optional>
          <Textarea
            id={`${id}-note`}
            value={note}
            maxLength={NOTE_LIMIT}
            onChange={(event) => setNote(event.target.value)}
            className="min-h-20 resize-y"
          />
        </Field>
        <p className="rounded-md bg-canvas-subtle px-3 py-2 text-[13px]">
          El ejecutivo responde el correo con una línea &quot;OR: número&quot; y la orden queda
          registrada en el caso automáticamente.
        </p>
        <DialogError message={send.error ? requestError(send.error) : null} />
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={send.isPending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={send.isPending}>
            {send.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Send aria-hidden="true" />
            )}
            Enviar al ejecutivo
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
