import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  Clock,
  FileCheck2,
  FileUp,
  Hourglass,
  Lock,
  PencilLine,
  RotateCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
} from "lucide-react";

import { Badge, type BadgeTone } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";

import { DELETE_SOON_DAYS, daysUntil, deletionText } from "../lib/auto-delete";
import { COMPLIANCE_LABELS, daysSince, formatDateTime, formatDay, sentAgoText } from "../lib/format";
import type { Compliance, QuotationStatus, QuotationSummary } from "../types/quotations.types";

const STATUS_LOOK: Record<QuotationStatus, { tone: BadgeTone; icon: typeof CheckCircle2 }> = {
  // Nothing wrong with a draft: neutral.
  borrador: { tone: "neutral", icon: PencilLine },
  // With the customer, waiting for an answer.
  enviada: { tone: "info", icon: Send },
  aceptada: { tone: "success", icon: ThumbsUp },
  rechazada: { tone: "danger", icon: ThumbsDown },
  // Being edited again after it went out: a step back, so amber.
  en_correccion: { tone: "warning", icon: RotateCcw },
  // Closed for good, nothing left to do: neutral, with a lock.
  finalizada: { tone: "neutral", icon: Lock },
  // Waiting on someone else: amber, like the validator's pending orders.
  pendiente_validacion: { tone: "warning", icon: Hourglass },
  // Validated, the files have to go into SIESA: still a step left, so not green yet.
  pendiente_carga: { tone: "info", icon: FileUp },
  // Loaded in SIESA: done.
  cargada: { tone: "success", icon: FileCheck2 },
};

/** The quotation's state with the API's own label; the icon carries it too, not only the color. */
export function QuotationStatusBadge({ status, label }: { status: QuotationStatus; label: string }) {
  const look = STATUS_LOOK[status] ?? { tone: "neutral" as BadgeTone, icon: PencilLine };
  const Icon = look.icon;
  return (
    <Badge tone={look.tone}>
      <Icon aria-hidden="true" /> {label}
    </Badge>
  );
}

/**
 * When a draft never sent to validation is deleted by itself (`deleted_on`), and why. In a row it
 * is one short line, the reason a hover away and read in full by screen readers; on the detail, the
 * whole sentence. Amber from DELETE_SOON_DAYS days left.
 */
export function DeletionNotice({ deletedOn, inline = false }: { deletedOn: string | null | undefined; inline?: boolean }) {
  if (!deletedOn) return null;
  const left = daysUntil(deletedOn);
  const soon = left <= DELETE_SOON_DAYS;
  const text = deletionText(deletedOn);
  if (inline) {
    return (
      <span title={text} className={cn("inline-flex items-center gap-1 text-xs", soon ? "font-medium text-warning" : "text-text-secondary")}>
        <Clock className="size-3.5" aria-hidden="true" />
        <span aria-hidden="true">
          {left <= 0 ? "Se elimina hoy" : left === 1 ? "Se elimina mañana" : `Se elimina el ${formatDay(deletedOn)}`}
        </span>
        <span className="sr-only">{text}</span>
      </span>
    );
  }
  return (
    <p role="note" className={cn("flex items-start gap-2 rounded-lg px-4 py-3 text-sm", soon ? "bg-warning-surface" : "bg-canvas-subtle")}>
      <Clock className={cn("mt-0.5 size-4 shrink-0", soon ? "text-warning" : "text-text-secondary")} aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}

/** From this many days without an answer, the follow-up turns amber. */
const FOLLOW_UP_DAYS = 8;

/**
 * The follow-up of a quotation with the customer, in one short line under its status: how long
 * since it was sent while it waits, or the answer once there is one (the note a hover away).
 * Nothing for a quotation that never went out.
 */
export function CustomerFollowUp({ item }: { item: QuotationSummary }) {
  if (item.status === "enviada" && item.sent_at) {
    const late = daysSince(item.sent_at) >= FOLLOW_UP_DAYS;
    return (
      <span
        title={`Enviada el ${formatDateTime(item.sent_at)}${item.sent_by ? ` por ${item.sent_by}` : ""}`}
        className={cn("inline-flex items-center gap-1 text-xs", late ? "font-medium text-warning" : "text-text-secondary")}
      >
        <Clock className="size-3.5" aria-hidden="true" />
        {sentAgoText(item.sent_at, item.send_count)}
      </span>
    );
  }
  if (!item.customer_response_label) return null;
  // The answer says itself in the badge while it is the status; then only its note follows.
  const answerShown = item.status === "aceptada" || item.status === "rechazada";
  if (answerShown && !item.response_note) return null;
  return (
    <span title={item.response_note ?? undefined} className="block max-w-64 truncate text-xs text-text-secondary">
      {answerShown ? item.response_note : `Respuesta: ${item.customer_response_label}${item.response_note ? `. ${item.response_note}` : ""}`}
    </span>
  );
}

const COMPLIANCE_LOOK: Record<Compliance, { tone: BadgeTone; icon: typeof CheckCircle2 }> = {
  cumple: { tone: "success", icon: CheckCircle2 },
  bajo_minimo: { tone: "danger", icon: TrendingDown },
  sin_objetivo: { tone: "warning", icon: CircleSlash },
  sin_costo: { tone: "warning", icon: AlertTriangle },
};

/**
 * Whether a new price passes the rule, with its word: the row tint alone never
 * carries it (DESIGN.md §3.6). The badge background is opaque, so it stays AA
 * on a tinted row (§3.5).
 */
export function ComplianceBadge({ compliance, label, className }: { compliance: Compliance; label?: string | null; className?: string }) {
  const look = COMPLIANCE_LOOK[compliance] ?? { tone: "neutral" as BadgeTone, icon: AlertTriangle };
  const Icon = look.icon;
  return (
    <Badge tone={look.tone} className={className}>
      <Icon aria-hidden="true" /> {label || COMPLIANCE_LABELS[compliance] || compliance}
    </Badge>
  );
}
