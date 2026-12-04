import type { BadgeTone } from "@/shared/components/ui/badge";

import type { DateSource, LineStatus } from "../types/supplier-service-level.types";

export { formatCompactCop, formatCop, formatDay, formatNumber, formatPct, formatWhen } from "@/features/service-level/lib/format";

/** On time is done; late asks for a reason; no entry is a warning; no delivery time is a gap in the table. */
export const LINE_STATUS: Record<LineStatus, { label: string; tone: BadgeTone; help: string }> = {
  cumplida: { label: "Cumplida", tone: "success", help: "La primera entrada llegó hasta la fecha límite, aunque trajera solo una parte." },
  incumplida: { label: "Incumplida", tone: "danger", help: "La primera entrada llegó después de la fecha límite." },
  sin_entrada: { label: "Sin entrada", tone: "warning", help: "No ha llegado ninguna entrada de la línea." },
  sin_tiempo: { label: "Sin tiempo", tone: "neutral", help: "El proveedor no tiene días de entrega en este C.O." },
};

/** Where the date that counts came from; the order's own date needs no mark. */
export const DATE_SOURCE: Record<Exclude<DateSource, "pedido">, { label: string; tone: BadgeTone; help: string }> = {
  automatica: { label: "Automática", tone: "info", help: "La fecha de la orden original, hallada por el «Docto. referencia»." },
  manual: { label: "Manual", tone: "neutral", help: "Alguien escribió la orden original." },
  por_revisar: {
    label: "Por revisar",
    tone: "warning",
    help: "El «Docto. referencia» parece una orden pero no es del proveedor: cuenta la fecha de la propia orden hasta que alguien la corrija.",
  },
};

/** «03/11/2026» or «03/11/2026 – 07/11/2026»; a dash without entries. */
export function entryRange(first: string | null, last: string | null, format: (value: string | null) => string): string {
  if (!first && !last) return "—";
  if (!first || !last || first === last) return format(first ?? last);
  return `${format(first)} – ${format(last)}`;
}
