"use client";

import { useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { formatDay, formatMargin, formatMoney, parseMarginInput, parseSupplierMarginInput } from "@/features/quotations/lib/format";
import Pager from "@/shared/components/pager";
import { Alert } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dialog, DialogFooter } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { ApiError, errorMessage } from "@/shared/lib/api-client";

import { useSession } from "@/features/session/hooks/use-session";
import type { SessionUser } from "@/features/session/types/session.types";

import {
  internalRequestKeys,
  useDecideInternalRequest,
  useDeleteInternalRequests,
  useInternalRequest,
  useInternalRequests,
} from "../hooks/use-internal-requests";
import { useSupportPermissions } from "../hooks/use-supports";
import {
  approvedText,
  internalStatusLabel,
  internalStatusTone,
  itemMode,
  marginPointsText,
  parseRequestPrice,
  priceInputText,
  requestedText,
} from "../lib/internal-requests";
import { attachToRequest } from "../services/internal-requests.service";
import {
  MAX_REQUEST_ATTACHMENTS,
  type ApprovedItem,
  type InternalRequestItem,
  type InternalSupportRequest,
} from "../types/internal-request.types";
import type { RequestStatus } from "../types/request.types";
import DeleteRequestsDialog from "./delete-requests-dialog";
import DiscardDialog from "./discard-dialog";
import { dateTime } from "./jdh-support";
import { approverText } from "./approver-field";
import { AttachmentPicker, EMPTY_ATTACHMENTS, RequestSupport, type AttachmentDraft } from "./request-attachments";

/**
 * Two sections (decided 2026-12-10): what waits for a decision and what was decided. The API
 * filters by one status at a time, so the history shows the approved or the rejected ones.
 */
type Section = "pendientes" | "historico";
const DECIDED: { value: Exclude<RequestStatus, "pendiente">; label: string }[] = [
  { value: "aprobada", label: "Aprobadas" },
  { value: "rechazada", label: "Rechazadas" },
];

const th = "px-3 py-2.5 text-left text-xs font-semibold text-text-secondary";
const td = "px-3 py-2.5 align-top";

/**
 * Whose requests the list holds: all of them (BI), the ones assigned to a director of the
 * commercial master, or the ones the person asked for.
 */
export type RequestScope = "review" | "assigned" | "own";

/** Whether the person may decide it now: the API says so; older builds, by BI's permission. */
const decidable = (request: InternalSupportRequest, review: boolean, me: SessionUser | undefined) =>
  request.can_decide ?? (review && request.status === "pendiente" && !askedBy(request, me));

/**
 * BI reviews every request; a director, the ones assigned to them; whoever quotes
 * sees their own. Two tabs: «Solicitudes pendientes» and «Histórico de excepciones» (approved or
 * rejected). Whoever may delete (`can_delete`: BI's leader, superadmins) ticks requests and
 * deletes them.
 */
export default function InternalRequestsBrowser({ scope }: { scope: RequestScope }) {
  const review = scope === "review";
  const panelId = useId();
  const [page, setPage] = useState(1);
  const [section, setSection] = useState<Section>("pendientes");
  const [decided, setDecided] = useState<(typeof DECIDED)[number]["value"]>("aprobada");
  const status: RequestStatus = section === "pendientes" ? "pendiente" : decided;
  const [text, setText] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  // Ticked requests, kept across pages until deleted or cleared.
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const canDelete = useSupportPermissions().data?.can_delete === true;
  const remove = useDeleteInternalRequests();
  const me = useSession().data;
  const q = useDebouncedValue(text.trim());
  const query = useInternalRequests(
    {
      page,
      size: 25,
      status,
      q: q || undefined,
      ...(scope === "own" ? { mine: true } : scope === "assigned" ? { assigned: true } : {}),
    },
    true,
    scope
  );
  const chooseSection = (next: Section) => {
    setSection(next);
    setPage(1);
    setTicked(new Set());
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Solicitudes de excepciones" className="flex gap-1 border-b border-border [&>button]:-mb-px max-md:[&>button]:min-h-11">
        <ViewTab selected={section === "pendientes"} onSelect={() => chooseSection("pendientes")} controls={panelId}>
          Solicitudes pendientes
        </ViewTab>
        <ViewTab selected={section === "historico"} onSelect={() => chooseSection("historico")} controls={panelId}>
          Histórico de excepciones
        </ViewTab>
      </div>
      <div id={panelId} role="tabpanel" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          aria-label="Buscar por cliente, proveedor o referencia"
          type="search"
          maxLength={100}
          placeholder="Cliente, proveedor o referencia"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setPage(1);
          }}
        />
        {section === "historico" && (
          <div role="group" aria-label="Decisión" className="flex shrink-0 gap-2">
            {DECIDED.map((option) => (
              <ToggleChip
                key={option.value}
                active={decided === option.value}
                onClick={() => {
                  setDecided(option.value);
                  setPage(1);
                  setTicked(new Set());
                }}
              >
                {option.label}
              </ToggleChip>
            ))}
          </div>
        )}
      </div>
      {canDelete && ticked.size > 0 && (
        <div className="flex flex-wrap items-center gap-3" aria-live="polite">
          <span className="text-sm tabular-nums text-text-secondary">
            {ticked.size === 1 ? "1 solicitud seleccionada" : `${ticked.size.toLocaleString("es-CO")} solicitudes seleccionadas`}
          </span>
          <Button variant="danger" size="sm" onClick={() => setDeleting(true)} className="max-md:h-11">
            <Trash2 aria-hidden="true" /> Eliminar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setTicked(new Set())} className="max-md:h-11">
            Quitar la selección
          </Button>
        </div>
      )}
      {notice && <Alert severity="success" onDismiss={() => setNotice(null)}>{notice}</Alert>}
      {query.isPending ? (
        <p aria-busy="true" className="text-sm text-text-secondary">Cargando solicitudes…</p>
      ) : query.isError ? (
        <Alert severity="danger">
          {errorMessage(query.error)}{" "}
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Reintentar</Button>
        </Alert>
      ) : query.data.items.length === 0 ? (
        <p className="text-sm text-text-secondary">
          {q
            ? "Ninguna solicitud coincide con la búsqueda."
            : section === "historico"
              ? decided === "aprobada"
                ? "Aún no hay excepciones aprobadas."
                : "Aún no hay excepciones rechazadas."
              : review
                ? "No hay solicitudes pendientes. Llegan cuando alguien las pide desde una cotización o desde aquí."
                : scope === "assigned"
                  ? "No tienes solicitudes pendientes asignadas. Cuando te asignen una, te llega a la campana."
                  : "No tienes solicitudes pendientes. Se piden desde una cotización o con «Pedir margen autorizado»."}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-[600px] text-sm">
              <caption className="sr-only">Solicitudes de apoyo interno</caption>
              <thead className="bg-canvas-subtle">
                <tr>
                  {canDelete && (
                    <th scope="col" className={`${th} w-10`}>
                      <input
                        type="checkbox"
                        aria-label="Seleccionar las solicitudes de esta página"
                        checked={query.data.items.every((item) => ticked.has(item.id))}
                        onChange={() =>
                          setTicked((current) => {
                            const next = new Set(current);
                            const all = query.data.items.every((item) => next.has(item.id));
                            for (const item of query.data.items) {
                              if (all) next.delete(item.id);
                              else next.add(item.id);
                            }
                            return next;
                          })
                        }
                        className="size-4 accent-[var(--primary)]"
                      />
                    </th>
                  )}
                  <th scope="col" className={th}>Solicitud</th>
                  <th scope="col" className={th}>Cliente</th>
                  <th scope="col" className={th}>Proveedor y referencias</th>
                  <th scope="col" className={th}>Estado</th>
                  <th scope="col" className={th}><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {query.data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas-subtle">
                    {canDelete && (
                      <td className={td}>
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar la solicitud ${item.number}`}
                          checked={ticked.has(item.id)}
                          onChange={() =>
                            setTicked((current) => {
                              const next = new Set(current);
                              if (!next.delete(item.id)) next.add(item.id);
                              return next;
                            })
                          }
                          className="size-4 accent-[var(--primary)]"
                        />
                      </td>
                    )}
                    <td className={td}>
                      <p className="font-medium tabular-nums">#{item.number}</p>
                      {item.kind_label && <p className="text-xs">{item.kind_label}</p>}
                      <p className="text-xs text-text-secondary">{item.requested_by} · {dateTime(item.created_at)}</p>
                      {item.approver && <p className="text-xs text-text-secondary">Aprobador: {approverText(item.approver)}</p>}
                    </td>
                    <td className={td}>
                      <p>{item.customer_name ?? "Sin nombre"}</p>
                      <p className="text-xs text-text-secondary">NIT {item.customer_nit}</p>
                    </td>
                    <td className={td}>
                      <p>{item.supplier_name ?? item.supplier_code}</p>
                      <p className="text-xs text-text-secondary">
                        {item.items.length === 1 ? item.items[0].sku : `${item.items.length} referencias`} · pedido del {formatDay(item.requested_for)}
                      </p>
                    </td>
                    <td className={td}>
                      <Badge tone={internalStatusTone(item.status)}>{internalStatusLabel(item)}</Badge>
                    </td>
                    <td className={`${td} text-right`}>
                      <Button variant="outline" size="sm" onClick={() => setOpenId(item.id)} aria-label={`Ver solicitud ${item.number}`}>
                        {decidable(item, review, me) ? "Revisar" : "Ver"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={query.data.page} size={query.data.size} total={query.data.total} count={query.data.items.length} onPageChange={setPage} />
        </>
      )}
      </div>
      {openId && <InternalRequestDialog key={openId} id={openId} scope={scope} onClose={() => setOpenId(null)} />}
      <DeleteRequestsDialog
        ids={deleting ? [...ticked] : []}
        remove={remove}
        onClose={() => setDeleting(false)}
        onDone={(deleted) => {
          setDeleting(false);
          setTicked(new Set());
          setNotice(deleted === 1 ? "Se eliminó 1 solicitud." : `Se eliminaron ${deleted.toLocaleString("es-CO")} solicitudes.`);
        }}
      />
    </div>
  );
}

type Choice = "persistente" | "unica_vez" | "rechazar";

/**
 * Whether the person asked for it: nobody decides their own request (the API answers 403).
 * By id when the API sends it, else by the email or name it records as the requester.
 */
function askedBy(request: InternalSupportRequest, me: SessionUser | undefined): boolean {
  if (!me) return false;
  if (request.requested_by_id) return request.requested_by_id === me.id;
  const by = request.requested_by.trim().toLowerCase();
  return by === me.email.toLowerCase() || by === me.displayName.trim().toLowerCase();
}

function InternalRequestDialog({ id, scope, onClose }: { id: string; scope: RequestScope; onClose: () => void }) {
  const review = scope === "review";
  const query = useInternalRequest(id, scope === "own");
  const me = useSession().data;
  const data = query.data;
  const own = data ? askedBy(data, me) : false;
  const canDecide = data ? decidable(data, review, me) : false;

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={data ? `${data.kind_label || "Solicitud de apoyo interno"} #${data.number}` : "Solicitud de apoyo interno"}
      wide
      isForm={canDecide}
    >
      {query.isPending ? (
        <p aria-busy="true" className="text-sm text-text-secondary">Cargando solicitud…</p>
      ) : query.isError ? (
        <Alert severity="danger">
          {errorMessage(query.error)}{" "}
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Reintentar</Button>
        </Alert>
      ) : !data ? null : canDecide ? (
        <DecisionForm key={data.version} request={data} onDone={onClose} onConflict={() => void query.refetch()} />
      ) : (
        <div className="space-y-4">
          <RequestSummary request={data} />
          <ItemsTable request={data} />
          {scope !== "own" && own && data.status === "pendiente" ? (
            <p className="text-sm text-text-secondary">La pediste tú: la decide otra persona.</p>
          ) : (
            <DecisionSummary request={data} />
          )}
          <RequestSupport request={data} canRemove={review || data.can_decide === true} />
        </div>
      )}
    </Dialog>
  );
}

function RequestSummary({ request }: { request: InternalSupportRequest }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {request.kind_label && (
        <div className="sm:col-span-2"><dt className="text-text-secondary">Qué se pide</dt><dd>{request.kind_label}</dd></div>
      )}
      <div><dt className="text-text-secondary">Cliente</dt><dd>{request.customer_name ?? "Sin nombre"} · NIT {request.customer_nit}</dd></div>
      <div><dt className="text-text-secondary">Proveedor</dt><dd>{request.supplier_name ?? request.supplier_code}</dd></div>
      <div><dt className="text-text-secondary">Cotización</dt><dd>{request.quotation_label ?? request.quotation_id ?? "Sin cotización: pedida desde el panel"}</dd></div>
      <div><dt className="text-text-secondary">Fecha del pedido</dt><dd>{formatDay(request.requested_for)}</dd></div>
      <div><dt className="text-text-secondary">Solicitó</dt><dd>{request.requested_by} · {dateTime(request.created_at)}</dd></div>
      <div><dt className="text-text-secondary">Acordado con</dt><dd>{request.agreed_with}</dd></div>
      <div>
        <dt className="text-text-secondary">Aprobador</dt>
        <dd>
          {request.approver ? approverText(request.approver) : "BI"}
          {request.approver?.admins_decide && <span className="block text-xs text-text-secondary">La deciden los administradores</span>}
        </dd>
      </div>
      <div className="sm:col-span-2"><dt className="text-text-secondary">Motivo</dt><dd className="whitespace-pre-wrap break-words">{request.reason}</dd></div>
    </dl>
  );
}

/** A supplier request lowers a «% Margen Garantizado»'s supplier minimum, which may go negative. */
const isSupplierRequest = (request: InternalSupportRequest) => request.kind === "proveedor";

/**
 * The margin columns: on a JDH request the rule's minimum and the authorized margin asked; on a
 * supplier one the supplier's minimum in force when asked (`target_margin_pct`) and the one asked.
 */
function marginColumns(request: InternalSupportRequest) {
  return isSupplierRequest(request)
    ? {
        floor: { label: "Mínimo proveedor vigente", of: (item: InternalRequestItem) => item.target_margin_pct ?? null },
        asked: "Mínimo proveedor solicitado",
      }
    : // A JDH reference asks a margin or a price (API #216): «15,00 %» or «$9.500».
      { floor: { label: "Mínimo", of: (item: InternalRequestItem) => item.min_margin_pct }, asked: "Pedido (margen o precio)" };
}

function ItemsTable({ request }: { request: InternalSupportRequest }) {
  const decided = request.status !== "pendiente";
  const columns = marginColumns(request);
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">Referencias de la solicitud</caption>
        <thead className="bg-canvas-subtle">
          <tr>
            <th scope="col" className={th}>Referencia</th>
            <th scope="col" className={`${th} text-right`}>Precio cotizado</th>
            <th scope="col" className={`${th} text-right`}>Margen cotizado</th>
            <th scope="col" className={`${th} text-right`}>{columns.floor.label}</th>
            <th scope="col" className={`${th} text-right`}>{columns.asked}</th>
            {decided && <th scope="col" className={`${th} text-right`}>Aprobado</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {request.items.map((item) => (
            <tr key={item.sku}>
              <td className={td}><p className="font-mono text-xs">{item.sku}</p><p>{item.description ?? "Sin descripción"}</p></td>
              <td className={`${td} text-right tabular-nums`}>{formatMoney(item.quoted_price)}</td>
              <td className={`${td} text-right tabular-nums`}>{formatMargin(item.margin_pct)}</td>
              <td className={`${td} text-right tabular-nums`}>{formatMargin(columns.floor.of(item))}</td>
              <td className={`${td} text-right tabular-nums`}>{requestedText(item)}</td>
              {decided && <td className={`${td} text-right tabular-nums`}>{approvedText(item)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DecisionSummary({ request }: { request: InternalSupportRequest }) {
  if (request.status === "pendiente") {
    const who = !request.approver
      ? "BI"
      : request.approver.admins_decide
        ? "los administradores o BI"
        : `${request.approver.name} o BI`;
    return <p className="text-sm text-text-secondary">Pendiente: la decide {who}.</p>;
  }
  const validity =
    request.decision === "unica_vez"
      ? `Válido solo el ${formatDay(request.valid_from ?? request.requested_for)}.`
      : request.decision === "persistente"
        ? `Vigente desde el ${formatDay(request.valid_from)}${request.valid_to ? ` hasta el ${formatDay(request.valid_to)}` : ", sin fecha de fin"}.`
        : null;
  return (
    <section className="space-y-1 rounded-lg border border-border p-4 text-sm">
      <p className="font-medium">{internalStatusLabel(request)}</p>
      {validity && <p>{validity}</p>}
      <p className="text-text-secondary">{request.decided_by} · {dateTime(request.decided_at)}</p>
      {request.decision_reason && <p className="whitespace-pre-wrap break-words">{request.decision_reason}</p>}
    </section>
  );
}

function DecisionForm({ request, onDone, onConflict }: { request: InternalSupportRequest; onDone: () => void; onConflict: () => void }) {
  const mutation = useDecideInternalRequest();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<Choice | null>(null);
  // Each reference is approved in the kind it asked (API #216): a margin, or a price.
  const [margins, setMargins] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      request.items.map((item) => [
        item.sku,
        itemMode(item) === "precio" ? priceInputText(item.requested_price) : marginPointsText(item.requested_margin_pct),
      ])
    )
  );
  const [included, setIncluded] = useState<Set<string>>(() => new Set(request.items.map((item) => item.sku)));
  // A support registered from a request starts, by default, on the order's day.
  const [validFrom, setValidFrom] = useState(request.requested_for);
  const [validTo, setValidTo] = useState("");
  const [note, setNote] = useState("");
  const [conflict, setConflict] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentDraft>(EMPTY_ATTACHMENTS);
  const [uploading, setUploading] = useState(false);
  const busy = mutation.isPending || uploading;

  const approving = choice === "persistente" || choice === "unica_vez";
  const forSupplier = isSupplierRequest(request);
  const columns = marginColumns(request);
  // A supplier's minimum may be 0 or negative, and must stay under the one in force when it was asked.
  const parseOne = (item: InternalRequestItem): { value: string } | { error: string } => {
    if (itemMode(item) === "precio") return parseRequestPrice(margins[item.sku] ?? "");
    const result = (forSupplier ? parseSupplierMarginInput : parseMarginInput)(margins[item.sku] ?? "");
    const floor = item.target_margin_pct;
    if (forSupplier && "value" in result && floor != null && Number(result.value) >= Number(floor)) {
      return { error: `debe ser menor que el mínimo vigente del proveedor (${formatMargin(floor)}).` };
    }
    return result;
  };
  const parsed = request.items
    .filter((item) => included.has(item.sku))
    .map((item) => ({ sku: item.sku, mode: itemMode(item), result: parseOne(item) }));
  const marginError = parsed.find((item) => "error" in item.result);
  const noteRequired = choice === "unica_vez" || choice === "rechazar";
  const errors = [
    approving && parsed.length === 0 && "Deja al menos una referencia para aprobar.",
    approving && marginError && "error" in marginError.result && `${marginError.sku}: ${marginError.result.error}`,
    choice === "persistente" && !validFrom && "Elige desde cuándo rige.",
    choice === "persistente" && validTo && validTo < validFrom && "La fecha de fin no puede ser anterior a la de inicio.",
    noteRequired && note.trim().length < 3 && (choice === "rechazar" ? "Escribe el motivo del rechazo." : "Escribe por qué se aprueba solo esta vez."),
    attachments.files.length > MAX_REQUEST_ATTACHMENTS && `Adjunta máximo ${MAX_REQUEST_ATTACHMENTS} archivos.`,
  ].filter(Boolean) as string[];
  const dirty = choice !== null || note.trim() !== "" || attachments.files.length > 0;

  /** The decision already stands: a failed upload is told, never undone. */
  async function upload() {
    if (attachments.files.length === 0) return;
    setUploading(true);
    try {
      await attachToRequest(request.id, attachments.files, attachments.description);
    } catch (failure) {
      toast.error(`La decisión quedó guardada, pero el soporte no se subió: ${errorMessage(failure)}`, { duration: Infinity });
    } finally {
      setUploading(false);
      await queryClient.invalidateQueries({ queryKey: internalRequestKeys.all });
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!choice || errors.length > 0 || busy) return;
    try {
      if (choice === "rechazar") {
        await mutation.mutateAsync({ kind: "reject", id: request.id, body: { version: request.version, reason: note.trim() } });
      } else {
        await mutation.mutateAsync({
          kind: "approve",
          id: request.id,
          body: {
            version: request.version,
            decision: choice,
            ...(choice === "persistente" ? { valid_from: validFrom, valid_to: validTo || null } : {}),
            note: note.trim(),
            items: parsed.map((item): ApprovedItem => {
              const value = "value" in item.result ? item.result.value : "";
              return item.mode === "precio" ? { sku: item.sku, approved_price: value } : { sku: item.sku, approved_margin_pct: value };
            }),
          },
        });
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
        onConflict();
      }
      return;
    }
    await upload();
    onDone();
  }

  const options: { value: Choice; label: string; hint: string }[] = forSupplier
    ? [
        {
          value: "persistente",
          label: "Registrar como apoyo",
          hint: "Crea una copia del % Margen Garantizado para este cliente y esta referencia, con el mínimo aprobado y las vigencias que pongas. El apoyo base no cambia.",
        },
        {
          value: "unica_vez",
          label: "Aprobar por una sola vez",
          hint: `Crea la copia con el mínimo aprobado solo para pedidos del ${formatDay(request.requested_for)}. El apoyo base no cambia.`,
        },
        { value: "rechazar", label: "Rechazar", hint: "No registra nada. Quien lo pidió ve el motivo." },
      ]
    : [
        { value: "persistente", label: "Registrar como apoyo", hint: "Queda en el maestro con las vigencias que pongas. El validador de pedidos lo aplica mientras esté vigente." },
        { value: "unica_vez", label: "Aprobar por una sola vez", hint: `Queda documentado y el validador lo aplica solo a pedidos del ${formatDay(request.requested_for)}.` },
        { value: "rechazar", label: "Rechazar", hint: "No registra nada. Quien lo pidió ve el motivo." },
      ];

  return (
    <>
      <form onSubmit={submit} className="space-y-5">
        <RequestSummary request={request} />
        {/* Whoever may decide it may also add and remove its files (API #206, the same rule). */}
        <RequestSupport request={request} canRemove />

        <fieldset className="space-y-2" disabled={mutation.isPending}>
          <legend className="mb-2 text-sm font-medium">Decisión</legend>
          {options.map((option) => (
            <label key={option.value} className="flex gap-3 rounded-lg border border-border p-3 text-sm has-[:checked]:border-primary">
              <input type="radio" name="decision" value={option.value} checked={choice === option.value} onChange={() => setChoice(option.value)} className="mt-0.5" />
              <span><span className="block font-medium">{option.label}</span><span className="text-text-secondary">{option.hint}</span></span>
            </label>
          ))}
        </fieldset>

        {approving ? (
          <fieldset className="space-y-2" disabled={mutation.isPending}>
            <legend className="text-sm font-medium">
              {forSupplier ? "Referencias y margen mínimo proveedor aprobado" : "Referencias y lo aprobado"}
            </legend>
            <p className="text-[13px] text-text-secondary">
              {forSupplier
                ? "Puedes ajustar el margen de cada referencia o quitar las que no se aprueban."
                : "Puedes ajustar el margen o el precio de cada referencia, según lo que pidió, o quitar las que no se aprueban. Un precio aprobado queda como «Precio mínimo autorizado»."}
            </p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[680px] text-sm">
                <caption className="sr-only">Referencias a aprobar</caption>
                <thead className="bg-canvas-subtle">
                  <tr>
                    <th scope="col" className={th}>Aprobar</th>
                    <th scope="col" className={th}>Referencia</th>
                    <th scope="col" className={`${th} text-right`}>Margen cotizado</th>
                    <th scope="col" className={`${th} text-right`}>{columns.floor.label}</th>
                    <th scope="col" className={`${th} text-right`}>{columns.asked}</th>
                    <th scope="col" className={`${th} w-36`}>Aprobado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {request.items.map((item) => {
                    const on = included.has(item.sku);
                    return (
                      <tr key={item.sku}>
                        <td className={td}>
                          <input
                            type="checkbox"
                            checked={on}
                            aria-label={`Aprobar ${item.sku}`}
                            onChange={() =>
                              setIncluded((current) => {
                                const next = new Set(current);
                                if (!next.delete(item.sku)) next.add(item.sku);
                                return next;
                              })
                            }
                          />
                        </td>
                        <td className={td}><p className="font-mono text-xs">{item.sku}</p><p>{item.description ?? "Sin descripción"}</p></td>
                        <td className={`${td} text-right tabular-nums`}>{formatMargin(item.margin_pct)}</td>
                        <td className={`${td} text-right tabular-nums`}>{formatMargin(columns.floor.of(item))}</td>
                        <td className={`${td} text-right tabular-nums`}>{requestedText(item)}</td>
                        <td className={td}>
                          <Input
                            // The decimal pad has no minus sign on iOS, and a supplier's minimum may be negative.
                            inputMode={itemMode(item) === "precio" ? "numeric" : forSupplier ? "text" : "decimal"}
                            aria-label={
                              itemMode(item) === "precio"
                                ? `Precio sin IVA por unidad aprobado para ${item.sku}`
                                : `Margen aprobado (%) para ${item.sku}`
                            }
                            placeholder={itemMode(item) === "precio" ? "$ sin IVA" : "%"}
                            disabled={!on}
                            value={margins[item.sku] ?? ""}
                            onChange={(event) => setMargins((current) => ({ ...current, [item.sku]: event.target.value }))}
                            className="text-right tabular-nums"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </fieldset>
        ) : (
          <ItemsTable request={request} />
        )}

        {choice === "persistente" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="internal-valid-from" className="block text-[13px] font-medium">Rige desde</label>
              <DatePicker id="internal-valid-from" value={validFrom} onChange={setValidFrom} disabled={mutation.isPending} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="internal-valid-to" className="block text-[13px] font-medium">
                Hasta <span className="font-normal text-text-secondary">(opcional)</span>
              </label>
              <DatePicker id="internal-valid-to" value={validTo} onChange={setValidTo} min={validFrom || undefined} placeholder="Sin fecha de fin" clearable disabled={mutation.isPending} />
            </div>
          </div>
        )}

        {choice && (
          <div className="space-y-1.5">
            <label htmlFor="internal-note" className="block text-[13px] font-medium">
              {choice === "rechazar" ? "Motivo del rechazo" : choice === "unica_vez" ? "Por qué se aprueba solo esta vez" : "Observación"}
              {choice === "persistente" && <span className="font-normal text-text-secondary"> (opcional)</span>}
            </label>
            <Textarea id="internal-note" maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} disabled={mutation.isPending} />
          </div>
        )}

        {choice && <AttachmentPicker value={attachments} onChange={setAttachments} disabled={busy} />}

        {conflict && <Alert severity="warning">Otra persona cambió la solicitud mientras la revisabas. Se recargó; revisa y decide de nuevo.</Alert>}
        {mutation.isError && !conflict && <Alert severity="danger">{errorMessage(mutation.error)}</Alert>}
        {choice && errors.length > 0 && <p className="text-[13px] text-text-secondary">{errors[0]}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => (dirty ? setDiscard(true) : onDone())}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!choice || errors.length > 0 || busy}>
            {uploading ? "Subiendo soporte…" : mutation.isPending ? "Guardando…" : choice === "rechazar" ? "Rechazar solicitud" : choice === "unica_vez" ? "Aprobar por una vez" : "Registrar apoyo"}
          </Button>
        </DialogFooter>
      </form>
      <DiscardDialog open={discard} onCancel={() => setDiscard(false)} onDiscard={onDone} />
    </>
  );
}
