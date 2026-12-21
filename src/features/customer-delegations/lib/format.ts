import type { BadgeTone } from "@/shared/components/ui/badge";
import { toDate, toIso } from "@/shared/lib/iso-date";

import type {
  AccessLevel,
  ClassifiedUser,
  ClassifiedUserStatus,
  DelegationEvent,
  DelegationStatus,
  SellerDelegation,
} from "../types/customer-delegations.types";

export const LEVEL_LABELS: Record<AccessLevel, string> = {
  all: "Todos los clientes en el cotizador",
  assigned: "Clientes de los vendedores asignados",
};

/** What each level opens, for the classification forms. */
export const LEVEL_HINTS: Record<AccessLevel, string> = {
  all: "Cotiza a cualquier cliente. En Actualización de listas solo ve los clientes de los vendedores que se le asignen.",
  assigned: "Cotiza y actualiza listas solo para los clientes de los vendedores que se le asignen, con fecha de inicio y de fin.",
};

export const DELEGATION_STATUS: Record<DelegationStatus, { label: string; tone: BadgeTone }> = {
  vigente: { label: "Vigente", tone: "success" },
  programada: { label: "Programada", tone: "info" },
  vencida: { label: "Vencida", tone: "neutral" },
  terminada: { label: "Terminada", tone: "neutral" },
};

const PERSON_STATUS: Record<ClassifiedUserStatus | "programada", { label: string; tone: BadgeTone }> = {
  vigente: { label: "Vigente", tone: "success" },
  programada: { label: "Programada", tone: "info" },
  vencido: { label: "Vencida", tone: "neutral" },
};

/**
 * The classification's status as the table says it. The API has two (`vigente`, `vencido`) and
 * sends `vigente` for one that starts later; that one reads «Programada», from `valid_from`.
 */
export function personStatus(person: Pick<ClassifiedUser, "status" | "valid_from">): { label: string; tone: BadgeTone } {
  if (person.status === "vigente" && person.valid_from > todayIso()) return PERSON_STATUS.programada;
  return PERSON_STATUS[person.status];
}

const count = new Intl.NumberFormat("es-CO");
export const formatCount = (n: number) => count.format(n);

const dayFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric" });

/** "22 dic 2026", from "YYYY-MM-DD": built from the parts, since es-CO writes «22 de dic. de 2026». */
export function formatDay(iso: string): string {
  const date = toDate(iso);
  if (!date) return iso;
  const parts = dayFormat.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("day")} ${part("month").replace(/\./g, "")} ${part("year")}`;
}

/** "25/11/2026, 3:40 p. m.", in Bogotá. */
export function formatMoment(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(iso));
}

/** Today in Bogotá as "YYYY-MM-DD": the API's dates are Bogotá's. */
export function todayIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parts.length === 10 ? parts : toIso(new Date());
}

/** «22 dic 2026 – 10 ene 2027», or «Desde 22 dic 2026, sin fecha de fin». */
export function formatRange(from: string, until: string | null): string {
  return until ? `${formatDay(from)} – ${formatDay(until)}` : `Desde ${formatDay(from)}, sin fecha de fin`;
}

export const sellerLabel = (seller: { seller_code: string; seller_name: string }) => `${seller.seller_name} (${seller.seller_code})`;

/** The «Clientes que ve» cell, in words. */
export function customersSeen(person: ClassifiedUser): string {
  if (person.classification.access_level === "all") return LEVEL_LABELS.all;
  const sellers = person.active_sellers;
  if (sellers.length === 0) return "Ningún vendedor asignado hoy";
  if (sellers.length === 1) return `Clientes de ${sellerLabel(sellers[0])}`;
  return `Clientes de ${formatCount(sellers.length)} vendedores`;
}

/** What an assignment does, said before it is saved. */
export function assignmentSummary({
  personName,
  sellers,
  from,
  until,
}: {
  personName: string;
  sellers: { code: string; name: string }[];
  from: string;
  until: string;
}): string {
  const whose =
    sellers.length === 1
      ? `${sellers[0].name} (${sellers[0].code})`
      : `${formatCount(sellers.length)} vendedores (${sellers.map((seller) => seller.name).join(", ")})`;
  return (
    `${personName} verá en el Cotizador y en Actualización de listas los clientes de ${whose} ` +
    `del ${formatDay(from)} al ${formatDay(until)}. Quien tiene la cartera la conserva y ve y edita lo que se haga para sus clientes.`
  );
}

const ACTION_LABELS: Record<string, string> = {
  classification_created: "Creó la clasificación",
  classification_updated: "Cambió la clasificación",
  user_classified: "Clasificó a la persona",
  user_classification_ended: "Quitó la clasificación",
  seller_delegated: "Asignó un vendedor",
  seller_delegation_changed: "Cambió las fechas de un vendedor",
  seller_delegation_ended: "Terminó la asignación de un vendedor",
};

export const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value : typeof value === "number" ? String(value) : null);
const isIsoDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const dayOrText = (value: string) => (isIsoDay(value) ? formatDay(value) : value);

/**
 * A short line from an event's detail: the seller, the classification and the dates it names. The
 * API stores the before and after; a changed end date reads «10 ene 2027 → 20 ene 2027».
 */
export function describeEvent(event: DelegationEvent): string | null {
  const detail = event.detail ?? {};
  const before = (detail.before ?? null) as Record<string, unknown> | null;
  const after = (detail.after ?? null) as Record<string, unknown> | null;
  const pick = (key: string) => text(after?.[key]) ?? text(detail[key]) ?? text(before?.[key]);
  const parts: string[] = [];
  const seller = pick("seller_name");
  const code = pick("seller_code");
  if (seller || code) parts.push(seller && code ? `${seller} (${code})` : (seller ?? code ?? ""));
  const nameBefore = text(before?.classification_name);
  const nameAfter = text(after?.classification_name);
  const classification = pick("classification_name") ?? pick("name");
  if (nameBefore && nameAfter && nameBefore !== nameAfter) parts.push(`${nameBefore} → ${nameAfter}`);
  else if (classification) parts.push(classification);
  if (before && after && typeof before.is_active === "boolean" && before.is_active !== after.is_active) {
    parts.push(after.is_active ? "reactivada" : "desactivada");
  }
  const untilBefore = text(before?.valid_until);
  const untilAfter = text(after?.valid_until);
  if (untilBefore && untilAfter && untilBefore !== untilAfter) {
    parts.push(`hasta ${dayOrText(untilBefore)} → ${dayOrText(untilAfter)}`);
  } else {
    const from = pick("valid_from");
    const until = pick("valid_until");
    if (from && until) parts.push(`${dayOrText(from)} – ${dayOrText(until)}`);
    else if (until) parts.push(`hasta ${dayOrText(until)}`);
  }
  const reason = pick("reason") ?? pick("note");
  if (reason) parts.push(`«${reason}»`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Sellers in force first, then scheduled, then the rest, newest first within each. */
export function sortDelegations(items: SellerDelegation[]): SellerDelegation[] {
  const rank: Record<DelegationStatus, number> = { vigente: 0, programada: 1, vencida: 2, terminada: 3 };
  return [...items].sort((a, b) => rank[a.status] - rank[b.status] || b.valid_from.localeCompare(a.valid_from));
}
