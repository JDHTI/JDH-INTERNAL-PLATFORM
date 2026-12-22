import type { DropdownOption } from "@/shared/components/ui/dropdown";
import { toNumber, type Decimal } from "@/shared/lib/format";

import type { SupportState, VocabularyEntry } from "../types/support.types";

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 2,
});
const percent = new Intl.NumberFormat("es-CO", {
  style: "percent",
  maximumFractionDigits: 2,
});
const plain = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 4 });
const date = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "UTC" });

const formatWith = (format: (value: number) => string) => (value: Decimal | null | undefined) => {
  const parsed = toNumber(value);
  return parsed === null ? "—" : format(parsed);
};

export const formatCop = formatWith((value) => cop.format(value));

/** The API sends fractions: 0.05 is 5%. */
export const formatPct = formatWith((value) => percent.format(value));

export const formatNumber = formatWith((value) => plain.format(value));

/** Dates are "YYYY-MM-DD"; read as UTC so the day never shifts with the zone. */
export function formatDay(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : date.format(parsed);
}

export const STATE_LABELS: Record<SupportState, string> = {
  vigente: "Vigente",
  vencido: "Vencido",
  programado: "Programado",
  inactivo: "Inactivo",
  anulado: "Anulado",
};

export const CASE_STATUS_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  en_analisis: "En análisis",
  programado: "Programado",
  implementado: "Implementado",
  descartado: "Descartado",
};

export const PRIORITY_LABELS: Record<string, string> = {
  baja: "Baja",
  media: "Media",
  alta: "Alta",
};

/**
 * Methods whose supplier value is a fraction, entered and shown as a percentage. «% Margen
 * Garantizado» joined them with API #187: its value is the guaranteed optimal margin.
 */
export const PERCENT_METHODS = [
  "pct_costo",
  "pct_precio_lista",
  "pct_ventas",
  "puntos_margen",
  "margen_minimo",
  "margen_minimo_categoria",
  "precio_neto",
];

/** The JDH margin exceptions: their margin is `min_margin_pct`, kept equal to `supported_margin_pct` (API #211). */
export const MIN_MARGIN_METHODS = ["margen_minimo", "margen_minimo_categoria"];

/** What a «% Margen Garantizado»'s value is called everywhere (API #187's `value_label`). */
export const GUARANTEED_VALUE_LABEL = "Margen garantizado óptimo";

/**
 * The supplier minimum's hint where it is typed: it is optional since API #187, and empty it
 * takes the general «Mínimo apoyado por proveedor» of the Ajuste de criterios.
 */
export function supplierMinimumHint(general: Decimal | null | undefined): string {
  const value = toNumber(general);
  return `Opcional. Vacío = Mínimo apoyado por proveedor del Ajuste de criterios${value === null ? "" : ` (${formatPct(value)})`}. Puede ser 0 o negativo, y menor que el ${GUARANTEED_VALUE_LABEL.toLowerCase()}.`;
}

/** «13 % (general)» or «15 % (propio)»: the supplier minimum a «% Margen Garantizado» uses, and where it comes from. */
export function supplierMinimumText(value: Decimal | null | undefined, source: "propio" | "general" | null | undefined): string {
  if (toNumber(value) === null) return "—";
  return source ? `${formatPct(value ?? null)} (${source})` : formatPct(value ?? null);
}

/**
 * Names of the calc methods ("Tipo apoyo"), the same the API publishes in
 * `catalogs.calc_method_labels`. Screens prefer the API's (useCalcMethodLabel);
 * these cover the time before it loads and the modules that do not read it.
 */
export const CALC_METHOD_LABELS: Record<string, string> = {
  pct_costo: "% Apoyo en Costo",
  pct_precio_lista: "% Apoyo en Precio Lista",
  valor_unidad: "$ Apoyo en Costo",
  valor_precio_lista: "$ Apoyo en Precio Lista",
  costo_neto: "$ Costo Apoyado",
  precio_neto: "% Margen Garantizado",
  margen_minimo: "Margen mínimo autorizado",
  margen_minimo_categoria: "Margen mínimo por categoría",
  precio_minimo: "Precio mínimo autorizado",
  puntos_margen: "Puntos de margen",
  pct_ventas: "% sobre ventas",
};

/** Names of the support classes ("Clase apoyo"), as `catalogs.kind_labels` publishes them. */
export const KIND_LABELS: Record<string, string> = {
  tactico_cliente: "Apoyo táctico",
  actividad_temporal: "Actividad descuento temporal",
  excepcion_margen: "Excepción JDH",
  lista_especial: "Lista especial",
  rebate: "Rebate",
  recuperacion_cliente: "Recuperación de cliente",
  liquidacion_inventario: "Liquidación de inventario",
  presupuesto: "Presupuesto",
};

/** The margin list a support's prices use (`margin_list`). */
export const MARGIN_LIST_LABELS: Record<string, string> = {
  margin_list: "Food Service",
  margin_wholesale: "Mayoristas",
  margin_mass_food: "Masivo Food",
  margin_market: "Market Apartadó",
  margin_salsamentarias: "Salsamentarias",
};

export const marginListLabel = (code: string | null | undefined) =>
  code ? (MARGIN_LIST_LABELS[code] ?? humanize(code.replace(/^margin_/, ""))) : null;

/** "no_vigente" -> "No vigente": a readable fallback for codes the UI does not know. */
export function humanize(code: string | null | undefined): string {
  if (!code) return "—";
  const text = code.replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const calcMethodLabel = (code: string | null | undefined, labels?: Record<string, string>) =>
  code ? (labels?.[code] ?? CALC_METHOD_LABELS[code] ?? humanize(code)) : "—";

/** Readable names for the codes of the closed fields; unknown codes are humanized. */
const CHOICE_LABELS: Record<string, Record<string, string>> = {
  calc_method: CALC_METHOD_LABELS,
  kind: KIND_LABELS,
  funding: { proveedor: "Proveedor", jdh: "JDH", mixto: "Mixto" },
  settlement_method: {
    nota_credito: "Nota crédito",
    pie_factura: "Pie de factura",
    costo_neto_facturado: "Costo neto facturado",
    rebate_periodico: "Rebate periódico",
  },
  value_unit: { unidad: "Unidad", caja: "Caja", kg: "Kilo" },
  status: { activo: "Activo", pendiente_revision: "Por revisar", anulado: "Anulado" },
};

/** `labels` are the API's own for that field, when it publishes them (calc_method_labels). */
export const choiceLabel = (field: string, code: string, labels?: Record<string, string>) =>
  labels?.[code] ?? CHOICE_LABELS[field]?.[code] ?? humanize(code);

/**
 * The three prices of a support, named the same everywhere (BI's words). The
 * short name is only for the compact table's sub-headers, with the full one
 * as their tooltip and accessible name.
 */
export const PRICE_LABELS = {
  list: { full: "Precio de lista", short: "Lista" },
  suggested: { full: "Precio apoyado sugerido", short: "Apoyado sug." },
  minimum: { full: "Precio apoyado mínimo", short: "Apoyado mín." },
} as const;

/** What `derived.margin_recomposed` measures since the API measures it at the supported price. */
export const RECOMPOSED_HELP =
  "Margen que deja el apoyo al precio apoyado mínimo, o al sugerido si no hay margen mínimo JDH.";

/**
 * JDH's authorized minimum margin of a support: `supported_margin_pct`, or for a margin
 * exception (`margen_minimo`, `margen_minimo_categoria`) its `min_margin_pct`, where the quoter
 * and the validator read it.
 */
export function authorizedMargin(support: {
  calc_method: string | null;
  supported_margin_pct?: Decimal | null;
  min_margin_pct: Decimal | null;
  derived: { supported_margin_pct?: Decimal | null; min_margin_pct?: Decimal | null } | null;
}): Decimal | null {
  if (MIN_MARGIN_METHODS.includes(support.calc_method ?? "")) return support.min_margin_pct ?? support.supported_margin_pct ?? null;
  // «Precio mínimo autorizado»: the margin its price leaves, which the API derives (API #214).
  if (support.calc_method === "precio_minimo") return support.derived?.min_margin_pct ?? null;
  return support.derived?.supported_margin_pct ?? support.supported_margin_pct ?? null;
}

/** The name of `supported_margin_pct` in rules v2, the same the form schema gives it. */
export const SUPPORTED_MARGIN_LABEL = "Excepción margen mínimo autorizado JDH";

/** What it means, for the edit dialog. */
export const SUPPORTED_MARGIN_HELP =
  "El margen mínimo que JDH autoriza para este apoyo. Con él se calcula el precio apoyado mínimo: (costo − apoyo) / (1 − margen).";

/**
 * In a «% Margen Garantizado» it sits beside the guaranteed margin and the supplier's minimum:
 * set, the minimum price is taken at this margin instead of the guaranteed one (the API's
 * pricing), and the supplier's amount does not change.
 */
export const GUARANTEED_EXCEPTION_HELP =
  "Opcional, la decide JDH. Si la escribes, el precio apoyado mínimo sale con este margen y no con el margen mínimo camarón: (costo − apoyo) / (1 − margen). Lo que pone el proveedor no cambia.";

/** What wrote a support's current version (`last_origin`). */
export const ORIGIN_LABELS: Record<string, string> = {
  manual: "Creado a mano",
  lote: "Lote desde el API",
  carga: "Carga masiva",
  edicion: "Edición",
  anulacion: "Anulación",
  vencimiento: "Vencido por una carga",
  aprobacion_jdh: "Aporte JDH aprobado",
  cancelacion_jdh: "Aporte JDH cancelado",
  importacion: "Importación del libro",
};

export const originLabel = (code: string | null | undefined) =>
  code ? (ORIGIN_LABELS[code] ?? humanize(code)) : "—";

const dateTime = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

/** A moment of the API (ISO with zone), in the browser's zone. */
export function formatWhen(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : dateTime.format(parsed);
}

const bogota = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

/** A moment of the API in Bogotá's time, whatever the browser's zone: the audit's dates. */
export function formatBogota(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : bogota.format(parsed);
}

const clock = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayAndClock = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "las 18:00" today, "el 11 nov, 18:00" any other day. */
export function formatPublishFrom(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const today = new Date();
  return parsed.toDateString() === today.toDateString()
    ? `las ${clock.format(parsed)}`
    : `el ${dayAndClock.format(parsed)}`;
}

/**
 * What the supplier gives, in the unit the calc method implies: fractions are
 * shown as %, agreed net values and per-unit values as pesos.
 */
export function formatSupplierValue(
  method: string | null,
  raw: Decimal | null
): string {
  const value = toNumber(raw);
  if (value === null) return "—";
  switch (method) {
    case "pct_costo":
    case "pct_precio_lista":
    case "pct_ventas":
    case "margen_minimo":
    case "margen_minimo_categoria":
    case "precio_neto":
      return formatPct(value);
    case "puntos_margen":
      return `${plain.format(value * 100)} pp`;
    case "valor_unidad":
    case "valor_precio_lista":
    case "costo_neto":
    case "precio_minimo":
      return formatCop(value);
    default:
      return formatNumber(value);
  }
}

/**
 * A support's value as people read it. In a «% Margen Garantizado» the value is the guaranteed
 * optimal margin (API #187 keeps `target_margin_pct` equal to it; older rows only had that one).
 */
export function supportValueText(support: {
  calc_method: string | null;
  supplier_value: Decimal | null;
  target_margin_pct: Decimal | null;
}): string {
  if (support.calc_method === "precio_neto") {
    const margin = toNumber(support.supplier_value) !== null ? support.supplier_value : support.target_margin_pct;
    return toNumber(margin) === null ? "—" : `${formatPct(margin)} garantizado óptimo`;
  }
  if (support.calc_method === "precio_minimo") {
    const price = formatSupplierValue(support.calc_method, support.supplier_value);
    return price === "—" ? price : `${price} mínimo`;
  }
  return formatSupplierValue(support.calc_method, support.supplier_value);
}

function entryValue(entry: VocabularyEntry): string {
  return typeof entry === "string" ? entry : (entry.value ?? entry.code ?? entry.name ?? "");
}

function entryLabel(entry: VocabularyEntry): string {
  if (typeof entry === "string") return humanize(entry);
  return entry.label ?? entry.name ?? humanize(entryValue(entry));
}

/**
 * Turns a catalog vocabulary into dropdown options. Free-form lists (regional,
 * channel, program) keep their own spelling; coded ones are humanized.
 */
export function toOptions(
  entries: VocabularyEntry[] | undefined,
  { raw = false }: { raw?: boolean } = {}
): DropdownOption[] {
  return (entries ?? [])
    .map((entry) => {
      const value = entryValue(entry);
      return { value, label: raw && typeof entry === "string" ? entry : entryLabel(entry) };
    })
    .filter((option) => option.value !== "");
}
