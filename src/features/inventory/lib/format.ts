import type { BadgeTone } from "@/shared/components/ui/badge";
import { toNumber, type Decimal } from "@/shared/lib/format";

import type { Breakdown, ItemStatus, Segment } from "../types/inventory.types";

const millions = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const whole = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const units = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit" });
const dayTime = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** «$9.714 M», as the area's board shows it; a dash without a figure. */
export function formatMillions(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : `$${millions.format(parsed / 1_000_000)} M`;
}

export function formatCop(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : cop.format(parsed);
}

/** Days of inventory, whole; a dash without sales. */
export function formatDays(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : whole.format(parsed);
}

export function formatUnits(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : units.format(parsed);
}

export const formatCount = (value: number) => whole.format(value);

/** «8 sep 2026». */
export function formatDay(value: string | null | undefined): string {
  return value ? day.format(Date.parse(`${value.slice(0, 10)}T00:00:00Z`)).replace(/\./g, "").replace(/ de /g, " ") : "—";
}

/** The stock photo's hour, with the day when it is not today. */
export function formatTaken(value: string): string {
  const taken = new Date(value);
  return taken.toDateString() === new Date().toDateString() ? time.format(taken) : dayTime.format(taken).replace(/\./g, "");
}

/** «Ver por»: what each row of the table is, and its first column's header. */
export const BREAKDOWNS: { key: Breakdown; label: string; column: string }[] = [
  { key: "co", label: "C.O.", column: "C.O." },
  { key: "bodega", label: "Bodega", column: "Bodega" },
  { key: "categoria", label: "Categoría", column: "Categoría" },
  { key: "subcategoria", label: "Subcategoría", column: "Subcategoría" },
  { key: "linea", label: "Línea", column: "Línea" },
  { key: "fabricante", label: "Fabricante", column: "Fabricante" },
  { key: "proveedor", label: "Proveedor", column: "Proveedor" },
];

export const SEGMENT_ORDER: Segment[] = ["bp", "bsp", "promocional", "otras"];
/** All but the promotional warehouses, as the API counts by default. */
export const DEFAULT_SEGMENTS: Segment[] = ["bp", "bsp", "otras"];

export const STATUS_LOOK: Record<ItemStatus, { label: string; tone: BadgeTone; help: string }> = {
  agotada: { label: "Agotada", tone: "danger", help: "Vendió en la ventana y no tiene existencia en los segmentos elegidos." },
  sobreinventario: { label: "Sobreinventario", tone: "warning", help: "Tiene inventario para más días de los que marca «Sobreinventario desde»." },
  sin_venta: { label: "Sin venta", tone: "neutral", help: "Tiene inventario y no vendió ninguna unidad en la ventana." },
  normal: { label: "Normal", tone: "success", help: "Tiene inventario y venta, por debajo del sobreinventario." },
};
