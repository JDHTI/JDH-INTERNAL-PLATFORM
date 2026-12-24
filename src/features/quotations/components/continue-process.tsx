"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Eye, FileSpreadsheet, FileText, Loader2, Lock, PencilLine, Send } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/shared/components/ui/alert";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import {
  useAnswerQuotation,
  useConfirmQuotation,
  useCorrectQuotation,
  useFinishQuotation,
  useSendQuotation,
  useUpdateOffer,
} from "../hooks/use-quotations";
import { type OfferFile, useOfferDownloads } from "../hooks/use-offer-downloads";
import { listsToChoose } from "../lib/choice-error";
import { formatCount, formatDateTime, formatLongDay, sentAgoText } from "../lib/format";
import { offerLines } from "../lib/offer";
import { hasSeveralLists } from "../lib/target-list";
import { type ListAction, type Quotation, isEditableStatus } from "../types/quotations.types";
import { ActionOption, BelowRuleAlert, SiesaStep, Stepper, isGeneralList } from "./confirm-wizard";
import { ConditionsStep, OfferSettingsStep, type OfferDraft, draftFrom, draftToSettings, draftValidityText } from "./offer-steps";
import { tomorrow } from "./review-dialogs";

/** The longest note on the customer's answer (the API's limit). */
const NOTE_MAX = 1000;

/** The states «Continuar proceso» has a next step for. */
export const hasNextStep = (quotation: Quotation) =>
  quotation.kind === "cotizacion" && (isEditableStatus(quotation.status) || ["enviada", "aceptada", "rechazada"].includes(quotation.status));

type Downloads = {
  /** A file of the current version was saved (from here or the top bar). */
  downloaded: boolean;
  onDownloaded: (version: number) => void;
};

/**
 * «Continuar proceso» of a customer quotation, the one way forward (API #185): define the offer,
 * download it and mark it sent; then record the customer's answer; then, accepted, take it to a
 * SIESA list or finish it, or correct it to send it again. What it shows follows the status.
 */
export default function ContinueDialog({
  quotation,
  basePath,
  open,
  onOpenChange,
  downloaded,
  onDownloaded,
}: {
  quotation: Quotation;
  basePath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & Downloads) {
  const close = () => onOpenChange(false);
  const editable = isEditableStatus(quotation.status);
  const [title, description] = editable
    ? [
        "Enviar al cliente",
        quotation.status === "en_correccion" && (quotation.send_count ?? 0) > 0
          ? `Revisa la oferta corregida, descárgala y márcala como enviada de nuevo (${(quotation.send_count ?? 0) + 1}.º envío).`
          : "Define la oferta, descárgala y márcala como enviada cuando se la mandes.",
      ]
    : quotation.status === "enviada"
      ? ["Respuesta del cliente", "Registra qué respondió el cliente, o ciérrala si no respondió."]
      : quotation.status === "aceptada"
        ? ["Aceptada por el cliente", "Lleva los precios a una lista de SIESA, o finaliza la cotización."]
        : ["Rechazada por el cliente", "Corrígela para enviarla de nuevo, o finalízala."];

  return (
    <Dialog open={open} onOpenChange={onOpenChange} isForm wide={editable} title={title} description={description}>
      {open &&
        (editable ? (
          <SendFlow quotation={quotation} basePath={basePath} onClose={close} downloaded={downloaded} onDownloaded={onDownloaded} />
        ) : quotation.status === "enviada" ? (
          <AnswerForm quotation={quotation} fromSent onClose={close} />
        ) : quotation.status === "aceptada" || quotation.status === "rechazada" ? (
          <Answered quotation={quotation} onClose={close} />
        ) : null)}
    </Dialog>
  );
}

const SEND_STEPS = ["Condiciones", "Descargas", "Envío"] as const;

/**
 * A draft or one in correction: the offer's settings and conditions (saved with one `PATCH
 * /offer`, only what changed), its files, and the mark that it went out. Marking it is enabled
 * once a file of this version was downloaded: the UI's own check, the API does not ask.
 */
function SendFlow({ quotation, basePath, onClose, downloaded, onDownloaded }: { quotation: Quotation; basePath: string; onClose: () => void } & Downloads) {
  const offer = useUpdateOffer(quotation.id);
  const send = useSendQuotation(quotation.id);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<OfferDraft>(() => draftFrom(quotation));
  const [validityError, setValidityError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const items = offerLines(quotation).length;
  const busy = offer.isPending || send.isPending;

  const saveOffer = () => {
    const result = draftToSettings(draft, quotation);
    if ("error" in result) {
      setValidityError(result.error);
      return;
    }
    setValidityError(null);
    setError(null);
    if (Object.keys(result.settings).length === 0) {
      setStep(1);
      return;
    }
    offer.mutate(
      { version: quotation.version, settings: result.settings },
      { onSuccess: () => setStep(1), onError: (failure) => setError(errorMessage(failure)) }
    );
  };

  const markSent = () => {
    setError(null);
    send.mutate(quotation.version, {
      onSuccess: () => {
        toast.success("Marcada como enviada al cliente. Cuando responda, registra su respuesta en «Continuar proceso».");
        onClose();
      },
      onError: (failure) => setError(errorMessage(failure)),
    });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === 0) saveOffer();
    else if (step === 1) setStep(2);
    else markSent();
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Stepper steps={SEND_STEPS} current={step} label="Pasos para enviar la cotización" />

      {step === 0 && (
        <>
          <OfferSettingsStep quotation={quotation} draft={draft} onChange={setDraft} validityError={validityError} />
          <div className="border-t border-border pt-5">
            <ConditionsStep draft={draft} onChange={setDraft} validityText={draftValidityText(draft, quotation)} />
          </div>
        </>
      )}
      {step === 1 && <DownloadsStep quotation={quotation} basePath={basePath} downloaded={downloaded} onDownloaded={onDownloaded} />}
      {step === 2 && (
        <div className="space-y-3 text-sm">
          <p>
            Envíale el PDF o el Excel al cliente por tu medio de siempre (correo, WhatsApp). Al marcarla como enviada, los precios y la
            oferta quedan congelados: ya no se editan. Solo si el cliente la rechaza se corrige para enviarla de nuevo.
          </p>
          {items === 0 ? (
            <Alert severity="danger">La oferta no tiene referencias con precio: no se puede enviar.</Alert>
          ) : (
            !downloaded && <Alert severity="info">Descarga el PDF o el Excel en «Descargas» antes de marcarla como enviada.</Alert>
          )}
        </div>
      )}

      <DialogError message={error} />
      <DialogFooter>
        {step === 0 ? (
          <Button variant="outline" onClick={onClose} disabled={busy} className="max-md:h-11">Cancelar</Button>
        ) : (
          <Button variant="outline" onClick={() => setStep(step - 1)} disabled={busy} className="max-md:h-11">
            <ArrowLeft aria-hidden="true" /> Atrás
          </Button>
        )}
        {step < 2 ? (
          <Button type="submit" disabled={busy} className="max-md:h-11">
            {offer.isPending && <Loader2 className="animate-spin" aria-hidden="true" />} Siguiente <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button type="submit" disabled={busy || !downloaded || items === 0} className="max-md:h-11">
            {send.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Marcar como enviada al cliente
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}

/** The offer as it goes out, its preview in its own tab and the two files. */
function DownloadsStep({ quotation, basePath, downloaded, onDownloaded }: { quotation: Quotation; basePath: string } & Downloads) {
  const { pending, download, dialog } = useOfferDownloads(quotation, onDownloaded);
  const items = offerLines(quotation).length;
  const seller = quotation.include_seller ? quotation.seller_contact : null;
  const fileButton = (file: OfferFile, label: string, Icon: typeof FileText) => (
    <Button variant="outline" onClick={() => void download(file)} disabled={pending !== null || items === 0} className="max-md:h-11">
      {pending === file ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Icon aria-hidden="true" />} {label}
    </Button>
  );
  return (
    <div className="space-y-4">
      <p className="text-sm">
        {formatCount(items)} {items === 1 ? "ítem" : "ítems"} · válida hasta el {formatLongDay(quotation.valid_until)}
        {seller ? ` · asesor: ${seller.name ?? seller.code}` : " · sin datos del vendedor"}
      </p>
      {items === 0 && (
        <Alert severity="danger">La oferta no tiene ítems: escribe precios nuevos en la cotización, o elige «Todas con precio» en Condiciones.</Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Link
          href={`${basePath}/${quotation.id}/oferta`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), "max-md:h-11")}
        >
          <Eye aria-hidden="true" /> Vista previa<span className="sr-only"> (se abre en una pestaña nueva)</span>
        </Link>
        {fileButton("pdf", "PDF cliente", FileText)}
        {fileButton("excel", "Excel cliente", FileSpreadsheet)}
      </div>
      <p role="status" className="flex items-center gap-1.5 text-[13px] text-text-secondary">
        {downloaded ? (
          <>
            <Check className="size-3.5 text-success" aria-hidden="true" /> Ya descargaste la oferta de esta versión.
          </>
        ) : (
          "Descarga al menos uno de los dos archivos para marcarla como enviada."
        )}
      </p>
      {dialog}
    </div>
  );
}

/**
 * What the customer received, to download again while waiting or answering: with a process to
 * follow, the files leave only from this dialog, never from the page (decided 2026-12-10).
 */
function SentFiles({ quotation }: { quotation: Quotation }) {
  const { pending, download, dialog } = useOfferDownloads(quotation);
  const empty = offerLines(quotation).length === 0;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-canvas-subtle px-3 py-2">
      <span className="text-[13px] text-text-secondary">La oferta que recibió el cliente:</span>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void download("pdf")} disabled={pending !== null || empty} className="max-md:h-11">
          {pending === "pdf" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />} PDF cliente
        </Button>
        <Button variant="outline" size="sm" onClick={() => void download("excel")} disabled={pending !== null || empty} className="max-md:h-11">
          {pending === "excel" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />} Excel cliente
        </Button>
      </div>
      {dialog}
    </div>
  );
}

type AnswerChoice = "aceptada" | "rechazada" | "sin_respuesta";

/**
 * The customer's answer. From `enviada` it also closes it unanswered (the note says why); a sent
 * one is not corrected (decided 2026-12-10: only a rejected one is). From `aceptada` or
 * `rechazada` it fixes a wrong answer, keeping the note to edit.
 */
function AnswerForm({ quotation, fromSent, onClose, onBack }: { quotation: Quotation; fromSent: boolean; onClose: () => void; onBack?: () => void }) {
  const id = useId();
  const answer = useAnswerQuotation(quotation.id);
  const finish = useFinishQuotation(quotation.id);
  const current = quotation.customer_response === "aceptada" || quotation.customer_response === "rechazada" ? quotation.customer_response : null;
  const [choice, setChoice] = useState<AnswerChoice | null>(fromSent ? null : current);
  const [note, setNote] = useState(fromSent ? "" : (quotation.response_note ?? ""));
  const [error, setError] = useState<string | null>(null);
  const busy = answer.isPending || finish.isPending;
  const withNote = choice !== null;

  const fail = (failure: Error) => setError(errorMessage(failure));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!choice) return;
    setError(null);
    const text = note.trim() || null;
    if (choice === "aceptada" || choice === "rechazada") {
      // Accepted or rejected, the dialog stays: it moves on to what comes next.
      answer.mutate(
        { version: quotation.version, answer: choice, note: text },
        {
          onSuccess: () => {
            toast.success(choice === "aceptada" ? "Respuesta registrada: aceptada." : "Respuesta registrada: rechazada.");
            onBack?.();
          },
          onError: fail,
        }
      );
    } else {
      finish.mutate(
        { version: quotation.version, note: text },
        {
          onSuccess: () => {
            toast.success("Cotización finalizada sin respuesta del cliente.");
            onClose();
          },
          onError: fail,
        }
      );
    }
  };

  const options: { value: AnswerChoice; title: string; hint: string }[] = [
    { value: "aceptada", title: "Aceptó", hint: "Luego llevas los precios a una lista de SIESA o la finalizas." },
    { value: "rechazada", title: "Rechazó", hint: "Luego la corriges para enviarla de nuevo, o la finalizas." },
    ...(fromSent
      ? [{ value: "sin_respuesta" as const, title: "Sin respuesta", hint: "Se finaliza sin respuesta y queda solo para consulta. Escribe por qué." }]
      : []),
  ];

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {fromSent && quotation.sent_at && (
        <p className="text-sm text-text-secondary">
          Enviada el {formatDateTime(quotation.sent_at)}
          {quotation.sent_by ? ` por ${quotation.sent_by}` : ""} · {sentAgoText(quotation.sent_at, quotation.send_count).replace("Enviada ", "")}
        </p>
      )}
      {fromSent && <SentFiles quotation={quotation} />}
      <fieldset className="min-w-0 space-y-2">
        <legend className="sr-only">Qué respondió el cliente</legend>
        {options.map((option) => (
          <ActionOption
            key={option.value}
            name={`${id}-answer`}
            value={option.value}
            checked={choice === option.value}
            onChange={setChoice}
            title={option.title}
            hint={option.hint}
          />
        ))}
      </fieldset>
      {withNote && (
        <Field
          label={choice === "sin_respuesta" ? "Por qué se cierra" : "Nota del cliente"}
          htmlFor={`${id}-note`}
          optional
          hint={choice === "sin_respuesta" ? undefined : "Lo que dijo, por ejemplo el precio de la competencia."}
        >
          <Textarea id={`${id}-note`} value={note} onChange={(event) => setNote(event.target.value)} maxLength={NOTE_MAX} rows={3} />
        </Field>
      )}
      <DialogError message={error} />
      <DialogFooter>
        {onBack ? (
          <Button variant="outline" onClick={onBack} disabled={busy} className="max-md:h-11">
            <ArrowLeft aria-hidden="true" /> Atrás
          </Button>
        ) : (
          <Button variant="outline" onClick={onClose} disabled={busy} className="max-md:h-11">Cancelar</Button>
        )}
        <Button type="submit" disabled={busy || choice === null} className="max-md:h-11">
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          {choice === "sin_respuesta" ? "Finalizar" : "Registrar respuesta"}
        </Button>
      </DialogFooter>
    </form>
  );
}

type NextChoice = ListAction | "finalizar" | "corregir";

const LIST_TITLES: Record<ListAction, string> = { actualizacion: "Actualización de lista", creacion: "Creación de lista" };

/**
 * Accepted or rejected: what comes next. Accepted, the prices go to a SIESA list (update or
 * create, to BI's validation) or it is finished; only a rejected one is corrected (409 from the
 * others, decided 2026-12-10), or finished. Either can still change the recorded answer, a quiet
 * link for a wrong click.
 */
function Answered({ quotation, onClose }: { quotation: Quotation; onClose: () => void }) {
  const [view, setView] = useState<"next" | "answer" | ListAction>("next");
  if (view === "answer") return <AnswerForm quotation={quotation} fromSent={false} onClose={onClose} onBack={() => setView("next")} />;
  if (view === "actualizacion" || view === "creacion") {
    return <ListStep quotation={quotation} action={view} onBack={() => setView("next")} onClose={onClose} />;
  }
  return <NextStep quotation={quotation} onClose={onClose} onList={setView} onChangeAnswer={() => setView("answer")} />;
}

function NextStep({
  quotation,
  onClose,
  onList,
  onChangeAnswer,
}: {
  quotation: Quotation;
  onClose: () => void;
  onList: (action: ListAction) => void;
  onChangeAnswer: () => void;
}) {
  const id = useId();
  const finish = useFinishQuotation(quotation.id);
  const correct = useCorrectQuotation(quotation.id);
  const [error, setError] = useState<string | null>(null);
  const accepted = quotation.status === "aceptada";
  const priced = quotation.lines.filter((line) => line.is_active && line.new_price !== null).length;

  // The reason a list option is off, in the person's words.
  const listBlocked = priced === 0 ? "No hay precios nuevos para llevar a una lista." : null;
  const updateBlocked =
    listBlocked ??
    (quotation.is_temporary_customer
      ? "Un cliente temporal no tiene lista en SIESA: solo se le crea una."
      : // With several lists, another one than list 1 can be updated: the API asks which.
        isGeneralList(quotation) && !hasSeveralLists(quotation)
        ? "La lista 1 no se actualiza por este medio: crea una lista."
        : null);
  const [choice, setChoice] = useState<NextChoice | null>(
    !accepted ? "corregir" : updateBlocked === null ? "actualizacion" : listBlocked === null ? "creacion" : "finalizar"
  );
  const busy = finish.isPending || correct.isPending;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!choice) return;
    setError(null);
    if (choice === "actualizacion" || choice === "creacion") onList(choice);
    else if (choice === "finalizar") {
      finish.mutate(
        { version: quotation.version, note: null },
        {
          onSuccess: () => {
            toast.success("Cotización finalizada. Queda para consultar y descargar.");
            onClose();
          },
          onError: (failure) => setError(errorMessage(failure)),
        }
      );
    } else {
      correct.mutate(quotation.version, {
        onSuccess: () => {
          toast.success("En corrección: ya puedes editarla y enviarla de nuevo.");
          onClose();
        },
        onError: (failure) => setError(errorMessage(failure)),
      });
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="space-y-1 text-sm">
        <p>
          {accepted ? "El cliente la aceptó" : "El cliente la rechazó"}
          {quotation.responded_at ? ` el ${formatDateTime(quotation.responded_at)}` : ""}.
        </p>
        {quotation.response_note && <p className="text-text-secondary">Nota: {quotation.response_note}</p>}
        {quotation.review_note && <p className="text-text-secondary">Devuelta por el área BI: {quotation.review_note}</p>}
      </div>
      <SentFiles quotation={quotation} />
      <fieldset className="min-w-0 space-y-2">
        <legend className="sr-only">Qué sigue</legend>
        {accepted && (
          <>
            <ActionOption
              name={`${id}-next`}
              value="actualizacion"
              checked={choice === "actualizacion"}
              onChange={setChoice}
              disabled={updateBlocked !== null}
              title="Generar actualización de lista"
              hint={
                updateBlocked ??
                (hasSeveralLists(quotation)
                  ? "Escribe los precios en una de las listas del cliente. Va a validación del área BI."
                  : `Escribe los precios en la lista del cliente, ${quotation.price_list_id ?? "sin lista"}. Va a validación del área BI.`)
              }
            />
            <ActionOption
              name={`${id}-next`}
              value="creacion"
              checked={choice === "creacion"}
              onChange={setChoice}
              disabled={listBlocked !== null}
              title="Generar creación de lista"
              hint={listBlocked ?? "Una lista nueva: el validador le pone el código y la descripción. Va a validación del área BI."}
            />
          </>
        )}
        {!accepted && (
          <ActionOption
            name={`${id}-next`}
            value="corregir"
            checked={choice === "corregir"}
            onChange={setChoice}
            title="Corregir"
            hint="Vuelve a editarse como un borrador y luego la envías de nuevo. La respuesta queda en el historial."
          />
        )}
        <ActionOption
          name={`${id}-next`}
          value="finalizar"
          checked={choice === "finalizar"}
          onChange={setChoice}
          title="Finalizar cotización"
          hint="Queda solo para consultar y descargar: no se edita, no se reabre ni se borra."
        />
      </fieldset>
      {/* For a wrong click only: quiet, under the options. */}
      <p className="text-[13px] text-text-secondary">
        ¿Registraste mal la respuesta?{" "}
        <button
          type="button"
          onClick={onChangeAnswer}
          className="rounded-sm underline underline-offset-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Cambiarla
        </button>
      </p>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy} className="max-md:h-11">Cancelar</Button>
        <Button type="submit" disabled={busy || choice === null} className="max-md:h-11">
          {busy ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : choice === "finalizar" ? (
            <Lock aria-hidden="true" />
          ) : choice === "corregir" ? (
            <PencilLine aria-hidden="true" />
          ) : null}
          {choice === "finalizar" ? "Finalizar" : choice === "corregir" ? "Corregir" : (
            <>
              Siguiente <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Accepted, to a SIESA list: which one and from when; it goes to BI's validation (`/confirm`). */
function ListStep({ quotation, action, onBack, onClose }: { quotation: Quotation; action: ListAction; onBack: () => void; onClose: () => void }) {
  const confirm = useConfirmQuotation(quotation.id);
  const [activation, setActivation] = useState(quotation.activation_date ?? tomorrow());
  const [error, setError] = useState<string | null>(null);
  // The customer's branches carry several lists and the API asked which one to update (API #254).
  const [mustChoose, setMustChoose] = useState<{ lists: string[]; detail: string } | null>(null);
  const [pickedList, setPickedList] = useState("");
  const failing = quotation.lines.filter((line) => line.is_active && line.compliance !== null && line.compliance !== "cumple").length;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mustChoose && !pickedList) {
      setError("Elige la lista que vas a actualizar.");
      return;
    }
    setError(null);
    confirm.mutate(
      // On a creation the validator names the list when validating.
      {
        version: quotation.version,
        options: { list_action: action, activation_date: activation, ...(mustChoose ? { price_list_id: pickedList } : {}) },
      },
      {
        onSuccess: () => {
          toast.success(`${LIST_TITLES[action]} enviada a validación del área BI.`);
          onClose();
        },
        onError: (failure) => {
          const lists = listsToChoose(failure);
          if (lists) {
            // Not an error to fix by hand: the lists to choose from open in the same step.
            setMustChoose({ lists, detail: errorMessage(failure) });
            setPickedList("");
            return;
          }
          setError(errorMessage(failure));
        },
      }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <h3 className="text-sm font-semibold">{LIST_TITLES[action]}</h3>
      {failing > 0 && <BelowRuleAlert count={failing} />}
      <SiesaStep
        quotation={quotation}
        action={action}
        activation={activation}
        onActivation={setActivation}
        choice={
          mustChoose && {
            ...mustChoose,
            value: pickedList,
            onChange: (list) => {
              setPickedList(list);
              setError(null);
            },
          }
        }
      />
      <p className="text-[13px] text-text-secondary">Pasa a validación del área BI; si la devuelven, vuelve a «Aceptada por el cliente».</p>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onBack} disabled={confirm.isPending} className="max-md:h-11">
          <ArrowLeft aria-hidden="true" /> Atrás
        </Button>
        <Button type="submit" disabled={confirm.isPending} className="max-md:h-11">
          {confirm.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Enviar a validación
        </Button>
      </DialogFooter>
    </form>
  );
}
