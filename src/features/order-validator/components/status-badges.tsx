import { Ban, CheckCircle2, Clock, Info, Scale, SlidersHorizontal, TrendingDown, TriangleAlert, UserCheck, Wine, type LucideIcon } from "lucide-react";

import { Badge, type BadgeTone } from "@/shared/components/ui/badge";
import { toNumber, type Decimal } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { formatCop } from "@/features/supports/lib/format";

import { OUTCOME_LABELS, RULE_EFFECT_LABELS, formatMarginPct, formatPointsGap } from "../lib/format";
import type {
  AlertCode,
  CheckOutcome,
  DiscountSource,
  OrderAlert,
  RuleEffect,
  SupportCheck,
  ValidationStatus,
} from "../types/order-validator.types";

const STATUS_TONE: Record<ValidationStatus, BadgeTone> = {
  listo_para_liberar: "success",
  pendiente_validacion: "warning",
  liberado: "info",
};

const STATUS_ICON: Record<ValidationStatus, LucideIcon> = {
  listo_para_liberar: CheckCircle2,
  pendiente_validacion: Clock,
  liberado: UserCheck,
};

/**
 * Green ready, amber pending, blue released by a person. The icon and the label
 * carry the state as well as the color (DESIGN.md §3.6); `label` is the API's own wording.
 */
export function StatusBadge({ status, label }: { status: ValidationStatus; label: string }) {
  const Icon = STATUS_ICON[status] ?? Clock;
  return (
    <Badge tone={STATUS_TONE[status] ?? "neutral"}>
      <Icon aria-hidden="true" /> {label}
    </Badge>
  );
}

/**
 * The order is ready only because the threshold was added to its margin: the
 * margin alone would not release it. A small icon on the same line as the
 * status and "Por margen", with the explanation as its tooltip, so it adds a
 * mark without adding a badge.
 */
export function ThresholdReleaseIcon() {
  const text = "Liberado por el umbral: pasa a listo solo por sumar el umbral al margen del pedido.";
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      tabIndex={0}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-info focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
    >
      <SlidersHorizontal className="size-4" aria-hidden="true" />
    </span>
  );
}

/**
 * The order is ready because its margin, with the file's threshold, reaches its
 * target, not because its lines all are. Its lines keep their own reasons.
 */
export function MarginReleaseBadge({ compact = false }: { compact?: boolean }) {
  return (
    <Badge tone="info" title="El margen del pedido, con el umbral, alcanza el objetivo.">
      <Scale aria-hidden="true" />
      {compact ? (
        <>
          Por margen<span className="sr-only">: liberado por el margen del pedido con el umbral</span>
        </>
      ) : (
        "Liberado por margen"
      )}
    </Badge>
  );
}

/**
 * Ready by the threshold on each line (API #207): every line short of its target reaches it
 * with the threshold. The lines keep their own status; the covered ones carry a chip.
 */
export function ItemThresholdReleaseBadge({ compact = false }: { compact?: boolean }) {
  const help = "Cada línea bajo su objetivo lo alcanza al sumarle el umbral, hasta 4 puntos.";
  return (
    <Badge tone="info" title={help}>
      <SlidersHorizontal aria-hidden="true" />
      {compact ? "Umbral por ítem" : "Liberado por umbral por ítem"}
      <span className="sr-only">: {help}</span>
    </Badge>
  );
}

/** A line under its target that reaches it with the threshold on each line; its status stays. */
export function ThresholdCoveredChip() {
  const help = "Está bajo su objetivo y lo alcanza al sumarle el umbral del archivo. Su estado no cambia.";
  return (
    <Badge tone="info" className="py-0 text-xs" title={help}>
      <SlidersHorizontal aria-hidden="true" /> Cubierta por umbral
      <span className="sr-only">: {help}</span>
    </Badge>
  );
}

/**
 * Ready by tolerance: the order's margin reaches the minimum and only a few
 * lines fall a little short of their target. The lines keep their reasons.
 */
export function ToleranceReleaseBadge({ compact = false }: { compact?: boolean }) {
  return (
    <Badge tone="info" title="El margen del pedido alcanza el mínimo de la tolerancia y solo unas pocas líneas quedan cerca de su objetivo.">
      <Scale aria-hidden="true" />
      {compact ? (
        <>
          Tolerancia<span className="sr-only">: liberado por tolerancia</span>
        </>
      ) : (
        "Liberado por tolerancia"
      )}
    </Badge>
  );
}

const ALERT_LOOK: Record<AlertCode, { tone: BadgeTone; icon: LucideIcon; short: string }> = {
  margen_100: { tone: "danger", icon: Ban, short: "Margen 100 %, revisar" },
  bajo_objetivo: { tone: "warning", icon: TrendingDown, short: "Bajo objetivo" },
  falta_impuesto_licor: { tone: "warning", icon: Wine, short: "Licor" },
  // Only informs (API #147): the file's cost is not the warehouse's average; nothing is held for it.
  costo_distinto: { tone: "info", icon: Info, short: "Costo distinto" },
};

/**
 * One alert of an order, with the API's label (or a short form in the dense
 * table) and its message as the tooltip and for screen readers. A 100 %
 * margin is red: nothing releases that order.
 */
export function AlertBadge({
  alert,
  compact = false,
  withMessage = true,
}: {
  alert: OrderAlert;
  compact?: boolean;
  /** False where the message is already written next to the badge. */
  withMessage?: boolean;
}) {
  const look = ALERT_LOOK[alert.code] ?? { tone: "warning" as BadgeTone, icon: TrendingDown, short: alert.label };
  const Icon = look.icon;
  return (
    <Badge tone={look.tone} title={withMessage ? alert.message : undefined}>
      <Icon aria-hidden="true" />
      {compact ? look.short : alert.label}
      {withMessage && <span className="sr-only">: {alert.message}</span>}
    </Badge>
  );
}

/** A line's own alerts, beside its reason. The liquor tax keeps its own badge, so it is left out here. */
export function LineAlertBadges({ codes, pointsBelow }: { codes: AlertCode[]; pointsBelow?: Decimal | null }) {
  return (
    <>
      {codes.includes("margen_100") && (
        <Badge tone="danger" className="py-0 text-xs">
          <Ban aria-hidden="true" /> Margen 100 %, revisar
        </Badge>
      )}
      {codes.includes("bajo_objetivo") && (
        <Badge tone="warning" className="py-0 text-xs" title="Está por debajo de su objetivo más de lo que se tolera.">
          <TrendingDown aria-hidden="true" />
          {toNumber(pointsBelow) !== null ? `${formatPointsGap(pointsBelow)} bajo objetivo` : "Bajo objetivo"}
        </Badge>
      )}
    </>
  );
}

const DISCOUNT_LOOK: Record<DiscountSource, { tone: BadgeTone; label: string; short: string; help: string }> = {
  actividad_temporal: {
    tone: "neutral",
    label: "Actividad temporal",
    short: "Act. temporal",
    help: "El descuento sale de una actividad temporal vigente el día de la validación.",
  },
  cliente: {
    tone: "info",
    label: "Descuento al cliente",
    short: "Cliente",
    help: "La referencia no tiene actividades temporales: el descuento se le dio al cliente. Solo informa.",
  },
  mal_montado: {
    tone: "danger",
    label: "Descuento mal montado",
    short: "Mal montado",
    help: "La referencia tiene actividades temporales, pero ninguna vigente el día de la validación: la línea queda retenida.",
  },
  actividad_vencida: {
    tone: "warning",
    label: "Actividad vencida",
    short: "Act. vencida",
    help: "La actividad temporal de la referencia ya venció: la línea se valida como un producto normal y el descuento es del cliente.",
  },
};

/**
 * The line's discount in a chip, with where it comes from (API #203), so it reads at a glance;
 * a badly keyed one is red, one under an ended activity (API #234) only a warning: the line is
 * not held for it. Without a discount, a dash; on an API that does not say where it
 * comes from, the figure as before.
 */
export function DiscountChip({
  pct,
  source,
  detail,
  compact = false,
}: {
  pct: Decimal | null | undefined;
  source: DiscountSource | null | undefined;
  /** The API's explanation of a badly keyed discount: when the activity was in force. */
  detail?: string | null;
  /** The dense table: the short label. */
  compact?: boolean;
}) {
  if (toNumber(pct ?? null) === null || toNumber(pct ?? null) === 0) return <span className="text-text-secondary">—</span>;
  const look = source ? DISCOUNT_LOOK[source] : undefined;
  if (!look) return <span className="tabular-nums">{formatMarginPct(pct ?? null)}</span>;
  const help = source === "mal_montado" && detail ? `${look.help} ${detail}` : look.help;
  return (
    // The neutral chip sits on the detail's subtle canvas: its own surface and border keep it a chip.
    <Badge tone={look.tone} title={help} className={cn("py-0 text-xs tabular-nums", look.tone === "neutral" && "border border-border bg-surface")}>
      {source === "mal_montado" && <TriangleAlert aria-hidden="true" />}
      {formatMarginPct(pct ?? null)} · {compact ? look.short : look.label}
      <span className="sr-only">: {help}</span>
    </Badge>
  );
}

const EFFECT_TONE: Record<RuleEffect, BadgeTone> = {
  libera: "success",
  retiene: "danger",
  alerta: "warning",
  informa: "neutral",
};

/** What a rule does, as a badge with its word: the color is never the only cue. */
export function RuleEffectBadge({ effect }: { effect: RuleEffect }) {
  return <Badge tone={EFFECT_TONE[effect] ?? "neutral"}>{RULE_EFFECT_LABELS[effect] ?? effect}</Badge>;
}

/**
 * The liquor consumption tax is missing: the product has it in the master and
 * the line came without it. It only shows then; a line that carries its tax has
 * nothing to flag. `amount` is what the line should carry per unit. It is a
 * warning, not a decision: the status does not change.
 */
export function LiquorTaxBadge({
  className,
  compact = false,
  amount,
}: {
  className?: string;
  compact?: boolean;
  amount?: Decimal | null;
}) {
  const expected = toNumber(amount);
  const title =
    expected !== null && expected > 0
      ? `Falta el impuesto al licor: el producto lo tiene y la línea no lo trae (debería traer ${formatCop(expected)} por unidad).`
      : "Falta el impuesto al licor: el producto lo tiene y la línea no lo trae.";
  return (
    <Badge tone="warning" className={className} title={title}>
      <Wine aria-hidden="true" />
      {compact ? (
        <>
          Licor<span className="sr-only">: {title}</span>
        </>
      ) : (
        <>
          Impuesto licor<span className="sr-only">: {title}</span>
        </>
      )}
    </Badge>
  );
}

const OUTCOME_TONE: Record<CheckOutcome, BadgeTone> = {
  cumple: "success",
  no_cumple: "danger",
  no_evaluable: "neutral",
};

export function OutcomeBadge({ outcome }: { outcome: CheckOutcome }) {
  return <Badge tone={OUTCOME_TONE[outcome] ?? "neutral"}>{OUTCOME_LABELS[outcome] ?? outcome}</Badge>;
}

const NO_EFFECT_HELP = "El apoyo aporta $0 en esta línea: no es lo que la libera ni la retiene.";

/** A support evaluated that brings no money here; the line stands on its own margin. */
export function NoEffectBadge({ check }: { check: SupportCheck }) {
  if (!check.no_effect) return null;
  return (
    <Badge tone="neutral" title={NO_EFFECT_HELP}>
      <Ban aria-hidden="true" /> Sin efecto<span className="sr-only">: {NO_EFFECT_HELP}</span>
    </Badge>
  );
}
