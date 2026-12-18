import { AlertTriangle, CircleSlash, ClipboardCheck, GitCompareArrows, Paperclip } from "lucide-react";

import { Badge, type BadgeTone } from "@/shared/components/ui/badge";

import { humanize, STATE_LABELS } from "../lib/format";
import { WITHOUT_CUSTOMER, type SupplierSupport, type SupportState } from "../types/support.types";

const STATE_TONE: Record<SupportState, BadgeTone> = {
  vigente: "success",
  vencido: "neutral",
  programado: "info",
  inactivo: "neutral",
  anulado: "danger",
};

/** The one state a support has; review is a separate flag, never a state. */
export function StateBadge({ value }: { value: SupportState }) {
  return <Badge tone={STATE_TONE[value] ?? "neutral"}>{STATE_LABELS[value] ?? humanize(value)}</Badge>;
}

const isoDay = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

/** Today plus one calendar month, as `YYYY-MM-DD`; the 31st lands on the next month's last day. */
function inOneMonth(today = new Date()): string {
  const lastOfNext = new Date(today.getFullYear(), today.getMonth() + 2, 0).getDate();
  return isoDay(new Date(today.getFullYear(), today.getMonth() + 1, Math.min(today.getDate(), lastOfNext)));
}

/**
 * A tactical support in force that ends within a month (today 20 Nov: ends by 20 Dec). Only the
 * tactical ones: the temporary activities are short by nature (decided 2026-11-20).
 */
export function expiresSoon(support: SupplierSupport): boolean {
  if (support.kind !== "tactico_cliente" || support.state !== "vigente") return false;
  // The API says it (`expiring`, with Bogotá's date); an older build leaves it to the browser's date.
  return support.expiring ?? (support.valid_to !== null && support.valid_to <= inOneMonth());
}

export const EXPIRES_SOON_TEXT = "Vence pronto";

/** The alert beside the dates of a tactical support about to end; its words are its tooltip. */
export function ExpiringMark({ support }: { support: SupplierSupport }) {
  if (!expiresSoon(support)) return null;
  return (
    <span className="inline-flex text-warning" title={EXPIRES_SOON_TEXT}>
      <AlertTriangle className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{EXPIRES_SOON_TEXT}</span>
    </span>
  );
}

/** How many documents back the support; nothing when it has none (the "Sin soporte" filter finds those). */
export function AttachmentBadge({ support }: { support: SupplierSupport }) {
  const total = support.attachment_count ?? 0;
  if (total === 0) return null;
  return (
    <Badge tone="neutral">
      <Paperclip aria-hidden="true" />
      {total === 1 ? "1 soporte" : `${total} soportes`}
    </Badge>
  );
}

/**
 * To whom and to what a support is assigned, when it is not one customer's reference (API #226):
 * the customer chip for a support without a customer (regional, unit, channel or everyone), the
 * product chip for the supplier's whole portfolio. Amber when the support is global: on
 * 2026-12-16 a support that lost its NIT priced every customer of Antioquia. What it covers is
 * the tooltip, and read after the chip.
 */
export function ScopeBadges({ support, only }: { support: SupplierSupport; /** One of the two, for a cell that shows only its side. */ only?: "customer" | "product" }) {
  const withoutCustomer = only !== "product" && isWithoutCustomer(support);
  const portfolio = only !== "customer" && isPortfolio(support);
  if (!withoutCustomer && !portfolio) return null;
  const tone: BadgeTone = support.is_global ? "warning" : "neutral";
  const warning = support.global_warning ?? undefined;
  return (
    <>
      {withoutCustomer && <ScopeBadge tone={tone} label={support.customer_scope_label ?? ""} warning={warning} />}
      {portfolio && <ScopeBadge tone={tone} label={support.product_scope_label ?? ""} warning={warning} />}
    </>
  );
}

/** No NIT and no business group: a regional, unit or channel, or every customer. */
export const isWithoutCustomer = (support: SupplierSupport) =>
  support.customer_scope !== undefined && WITHOUT_CUSTOMER.includes(support.customer_scope) && Boolean(support.customer_scope_label);

/** No SKU and no category: the supplier's whole portfolio. */
export const isPortfolio = (support: SupplierSupport) => support.product_scope === "portafolio" && Boolean(support.product_scope_label);

function ScopeBadge({ tone, label, warning }: { tone: BadgeTone; label: string; warning?: string }) {
  return (
    // Wraps instead of cutting: in the narrow customer column the regional's name is the point.
    <Badge tone={tone} title={warning ?? label} className="whitespace-normal">
      <span className="min-w-0 break-words">{label}</span>
      {warning && <span className="sr-only">. {warning}</span>}
    </Badge>
  );
}

/** Why a support shows «Sin efecto»: the API counts it as 0. */
export const NO_EFFECT_HELP = "El costo apoyado supera el costo actual: el apoyo no aporta.";

/** Review, conflicts, issues and a support without effect only render when present: a clean row stays quiet. */
export function FlagBadges({ support }: { support: SupplierSupport }) {
  const issueCount = support.issues.length;
  return (
    <>
      {support.derived?.support_above_cost && (
        <Badge tone="warning" title={NO_EFFECT_HELP}>
          <CircleSlash aria-hidden="true" /> Sin efecto<span className="sr-only">: {NO_EFFECT_HELP}</span>
        </Badge>
      )}
      {support.needs_review && (
        <Badge tone="warning">
          <ClipboardCheck aria-hidden="true" /> Por revisar
        </Badge>
      )}
      {support.has_conflicts && (
        <Badge tone="danger">
          <GitCompareArrows aria-hidden="true" /> Conflicto
        </Badge>
      )}
      {issueCount > 0 && (
        <Badge tone="warning">
          <AlertTriangle aria-hidden="true" />
          {issueCount === 1 ? "1 novedad" : `${issueCount} novedades`}
        </Badge>
      )}
    </>
  );
}
