import { toNumber, type Decimal } from "@/shared/lib/format";

import type { AgeBucket, PendingBy, PurchaseFilters, ReceivedBy } from "../types/purchases.types";

export { formatCop, formatCount, formatDay, formatMillions, formatUnits } from "@/features/inventory/lib/format";

const oneDecimal = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat("es-CO", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whenDay = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric" });
const whenTime = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit" });
const monthName = new Intl.DateTimeFormat("es-CO", { month: "short", year: "2-digit", timeZone: "UTC" });

/** «8 d»; a dash without days. */
export function formatLeadDays(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : `${whole.format(parsed)} d`;
}

/** «6,7 días», for a card. */
export function formatAverageDays(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : `${oneDecimal.format(parsed)} días`;
}

export function formatShare(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : pct.format(parsed);
}

/** «7 dic 2026, 12:29 p. m.», in local time. */
export function formatWhen(value: string): string {
  const moment = new Date(value);
  return `${whenDay.format(moment).replace(/\./g, "").replace(/ de /g, " ")}, ${whenTime.format(moment)}`;
}

/** «Ene 26» from «2026-01». */
export function formatMonth(key: string): string {
  const text = monthName.format(Date.parse(`${key}-01T00:00:00Z`)).replace(/\./g, "").replace(" de ", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const BUCKET_LABEL: Record<AgeBucket, string> = {
  "0-15": "0–15 días",
  "16-30": "16–30 días",
  "31-60": "31–60 días",
  "61+": "Más de 60 días",
};
/** The buckets past 30 days: the order is late by any delivery time the area uses. */
export const OLD_BUCKETS: AgeBucket[] = ["31-60", "61+"];

export const PENDING_BREAKDOWNS: { key: PendingBy; label: string }[] = [
  { key: "proveedor", label: "Proveedor" },
  { key: "nit", label: "NIT de la orden" },
  { key: "co", label: "C.O." },
  { key: "bodega", label: "Bodega" },
  { key: "categoria", label: "Categoría" },
  { key: "subcategoria", label: "Subcategoría" },
  { key: "linea", label: "Línea" },
  { key: "fabricante", label: "Fabricante" },
  { key: "orden", label: "Orden" },
];

export const RECEIVED_BREAKDOWNS: { key: ReceivedBy; label: string }[] = [
  { key: "mes", label: "Mes" },
  { key: "proveedor", label: "Proveedor" },
  { key: "nit", label: "NIT del documento" },
  { key: "co", label: "C.O." },
  { key: "bodega", label: "Bodega" },
  { key: "categoria", label: "Categoría" },
  { key: "subcategoria", label: "Subcategoría" },
  { key: "linea", label: "Línea" },
  { key: "fabricante", label: "Fabricante" },
  { key: "origen", label: "Origen" },
  { key: "motivo", label: "Motivo" },
];

/** The filter a row of each breakdown stands for. A month is a period, not a filter. */
export const ROW_FILTER: Partial<Record<PendingBy | ReceivedBy, keyof PurchaseFilters>> = {
  proveedor: "supplier",
  nit: "nit",
  co: "co",
  bodega: "warehouse",
  orden: "document",
  categoria: "category",
  subcategoria: "subcategory",
  linea: "line",
  fabricante: "manufacturer",
  origen: "origin",
  motivo: "reason",
};

/** «8 · TEAM FOODS», «001 · ANTIOQUIA», or the value; the API names the rows without one. */
export function rowName(key: string | null, name: string | null): string {
  if (key && name && name !== key) return `${key} · ${name}`;
  return name ?? key ?? "Sin dato";
}
