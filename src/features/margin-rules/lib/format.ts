import { formatMargin } from "@/features/commercial-masters/lib/margins";

import type { MarginChannel, MarginScope, Recompute, SupplierMargin } from "../types/margin-rules.types";

export { formatMargin };

/** The supplier columns, in the margin master's order. */
export const SUPPLIER_CHANNELS = [
  { key: "food", label: "Food Service" },
  { key: "mayoristas", label: "Mayoristas" },
  { key: "masivo_food", label: "Masivo Food" },
  { key: "market", label: "Market" },
] as const;

export type SupplierChannel = (typeof SUPPLIER_CHANNELS)[number]["key"];

export const CHANNEL_LABELS: Record<MarginChannel, string> = {
  food: "Food Service",
  mayoristas: "Mayoristas",
  masivo_food: "Masivo Food",
};

/** An exception with no channel applies to the three. */
export const channelLabel = (channel: MarginChannel | null) => (channel ? CHANNEL_LABELS[channel] : "Todos");

export const SCOPE_LABELS: Record<MarginScope, string> = {
  sku: "Referencia",
  grupo: "Grupo",
  subcategoria: "Subcategoría",
  categoria: "Categoría",
};

/** The order a person thinks of them in, narrowest first. */
export const SCOPES: MarginScope[] = ["sku", "grupo", "subcategoria", "categoria"];

export const supplierLabel = (code: string | null, name: string | null | undefined) =>
  code === null ? "Sin proveedor" : name || `Proveedor ${code}`;

/** «Food Service 20 % · Mayoristas 13 % · …», skipping the empty channels. */
export function describeSupplierMargins(item: Partial<Record<keyof SupplierMargin, unknown>>): string {
  const parts = SUPPLIER_CHANNELS.flatMap(({ key, label }) => {
    const value = item[key];
    return typeof value === "string" || typeof value === "number" ? [`${label} ${formatMargin(value)}`] : [];
  });
  return parts.length > 0 ? parts.join(" · ") : "Sin márgenes";
}

const count = new Intl.NumberFormat("es-CO");
const products = (n: number) => `${count.format(n)} ${n === 1 ? "producto" : "productos"}`;

/** What a write did to the products, for the toast after it. */
export function recomputeMessage(report: Recompute): string {
  if (!report.applied) {
    return report.changed === 0
      ? "Ningún producto cambiaría de margen al activar las reglas."
      : `${products(report.changed)} ${report.changed === 1 ? "cambiaría" : "cambiarían"} de margen al activar las reglas.`;
  }
  return report.changed === 0
    ? "Ningún producto cambió de margen."
    : `${products(report.changed)} ${report.changed === 1 ? "cambió" : "cambiaron"} de margen.`;
}

export const formatCount = (n: number) => count.format(n);

/** Case and accents aside: "jose" finds "José". */
export const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "25/11/2026, 3:40 p. m." */
export function formatMoment(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(iso));
}

/** The migration and the products copy from the DWH sign with a technical name. */
export const actorName = (actor: string | null) =>
  !actor ? "—" : actor.startsWith("migracion") ? "Migración" : actor === "sync" ? "Copia del DWH" : actor;
