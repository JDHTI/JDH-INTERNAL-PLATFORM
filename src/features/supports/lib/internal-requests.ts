import { parsePriceInput } from "@/features/quotations/lib/format";
import { toNumber } from "@/shared/lib/format";

import type { InternalDecision, InternalRequestItem, InternalSupportRequest, RequestItemMode } from "../types/internal-request.types";
import { formatPct } from "./format";

/** The per-row choice of a JDH request (API #216). */
export const ITEM_MODE_OPTIONS: { value: RequestItemMode; label: string }[] = [
  { value: "margen", label: "Margen" },
  { value: "precio", label: "Precio" },
];

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

/** «$9.500», or «—». */
export function formatRequestPrice(value: string | number | null | undefined): string {
  const number = toNumber(value ?? null);
  return number === null ? "—" : pesos.format(number);
}

/** A whole price in pesos, above zero: what a `precio` item asks or approves. */
export function parseRequestPrice(text: string): { value: string } | { error: string } {
  const parsed = parsePriceInput(text);
  if ("error" in parsed) return parsed;
  if (parsed.value === null || Number(parsed.value) <= 0) return { error: "Escribe el precio sin IVA, mayor que cero." };
  return { value: parsed.value };
}

/** Whole pesos as they are typed back: "9500". */
export function priceInputText(value: string | number | null | undefined): string {
  const number = toNumber(value ?? null);
  return number === null ? "" : String(Math.round(number));
}

/** The margin a price leaves over a cost, 1 − cost / price; null when either is unknown. */
export function marginAtPrice(cost: string | number | null | undefined, price: string | number | null | undefined): number | null {
  const c = toNumber(cost ?? null);
  const p = toNumber(price ?? null);
  return c === null || p === null || p <= 0 ? null : 1 - c / p;
}

export const itemMode = (item: Pick<InternalRequestItem, "mode">): RequestItemMode => item.mode ?? "margen";

/** What a reference asked, «15,00 %» or «$9.500» (with the margin it leaves, when known). */
export function requestedText(item: InternalRequestItem): string {
  if (itemMode(item) === "precio") {
    const price = formatRequestPrice(item.requested_price);
    return toNumber(item.requested_margin_pct) === null ? price : `${price} (margen ${formatPct(item.requested_margin_pct)})`;
  }
  return formatPct(item.requested_margin_pct);
}

/** What was approved, in the kind it was asked; «No aprobado» when the reference was left out. */
export function approvedText(item: InternalRequestItem): string {
  if (itemMode(item) === "precio") return toNumber(item.approved_price ?? null) === null ? "No aprobado" : formatRequestPrice(item.approved_price);
  return item.approved_margin_pct === null ? "No aprobado" : formatPct(item.approved_margin_pct);
}

const isoDayInBogota = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" });

/** Today in Bogotá, "YYYY-MM-DD": the default day of the order. */
export const todayInBogota = () => isoDayInBogota.format(new Date());

/** A fraction ("0.16") as the points a person types back ("16"). */
export function marginPointsText(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const points = Math.round(Number(value) * 10000) / 100;
  return Number.isFinite(points) ? String(points).replace(".", ",") : "";
}

export const DECISION_LABELS: Record<InternalDecision, string> = {
  persistente: "Registrado como apoyo",
  unica_vez: "Única vez",
};

/** The status as one label: an approval says which kind it was. */
export function internalStatusLabel(request: Pick<InternalSupportRequest, "status" | "decision">): string {
  if (request.status === "aprobada") return request.decision ? `Aprobada · ${DECISION_LABELS[request.decision]}` : "Aprobada";
  return request.status === "rechazada" ? "Rechazada" : "Pendiente";
}

export const internalStatusTone = (status: InternalSupportRequest["status"]) =>
  status === "aprobada" ? "success" : status === "rechazada" ? "danger" : "warning";
