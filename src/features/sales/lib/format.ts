import { toNumber, type Decimal } from "@/shared/lib/format";

import type { Grain, SalesBy } from "../types/sales.types";

export { formatCop, formatCount, formatDay, formatMillions, formatUnits } from "@/features/inventory/lib/format";

const pct = new Intl.NumberFormat("es-CO", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
const shortMonth = new Intl.DateTimeFormat("es-CO", { month: "short", year: "2-digit", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function formatShare(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : pct.format(parsed);
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** «marzo 2026», from any day of the month. */
export function formatMonthName(value: string): string {
  return month.format(Date.parse(`${value.slice(0, 7)}-01T00:00:00Z`)).replace(" de ", " ");
}

/** A period of the series: «mié 3 abr 2026», «Abr 26» or «2026». */
export function formatPeriod(period: string, grain: Grain): string {
  if (grain === "anio") return period;
  if (grain === "mes") return capital(shortMonth.format(Date.parse(`${period}-01T00:00:00Z`)).replace(/\./g, "").replace(" de ", " "));
  return day.format(Date.parse(`${period}T00:00:00Z`)).replace(/\./g, "").replace(/,/g, "").replace(/ de /g, " ");
}

/** «Ver por»: each breakdown, its first column, and the filter a row of it sets. */
export const SALES_BREAKDOWNS: { key: SalesBy; label: string; filter: "co" | "warehouses" | "category" | "subcategory" | "line" | "manufacturer" | "supplier" | "channel" | "reference" }[] = [
  { key: "co", label: "C.O.", filter: "co" },
  { key: "bodega", label: "Bodega", filter: "warehouses" },
  { key: "categoria", label: "Categoría", filter: "category" },
  { key: "subcategoria", label: "Subcategoría", filter: "subcategory" },
  { key: "linea", label: "Línea", filter: "line" },
  { key: "fabricante", label: "Fabricante", filter: "manufacturer" },
  { key: "proveedor", label: "Proveedor", filter: "supplier" },
  { key: "canal", label: "Canal", filter: "channel" },
  { key: "referencia", label: "Referencia", filter: "reference" },
];
