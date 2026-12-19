import { saveBlob } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";

import type { Quotation, QuotationLine } from "../types/quotations.types";

/** How a reference reads in «Actualización de lista de precios» (API #229). */
export type NoticeState = "Cambia" | "Nueva" | "Se mantiene";

export interface NoticeLine {
  line: QuotationLine;
  previous: number | null;
  next: number;
  state: NoticeState;
  /** New over previous minus one; only when it changes. */
  variation: number | null;
}

const ORDER: Record<NoticeState, number> = { Cambia: 0, Nueva: 1, "Se mantiene": 2 };

/**
 * The same rule as the API's workbook: active SIESA references with some price (the new one,
 * else the current one). It changes when the current price exists and the new one differs; it is
 * new without a current price. Changes first, then new ones, then the ones that stay.
 */
export function noticeLines(quotation: Quotation): NoticeLine[] {
  const rows: NoticeLine[] = [];
  for (const line of quotation.lines) {
    if (!line.is_active || line.origin === "local") continue;
    const previous = toNumber(line.last_price);
    const next = toNumber(line.new_price) ?? previous;
    if (next === null) continue;
    const state: NoticeState = previous === null ? "Nueva" : next !== previous ? "Cambia" : "Se mantiene";
    rows.push({ line, previous, next, state, variation: state === "Cambia" && previous ? next / previous - 1 : null });
  }
  return rows.sort((a, b) => ORDER[a.state] - ORDER[b.state]);
}

export function noticeCounts(rows: NoticeLine[]): Record<NoticeState, number> {
  const counts: Record<NoticeState, number> = { Cambia: 0, Nueva: 0, "Se mantiene": 0 };
  for (const row of rows) counts[row.state] += 1;
  return counts;
}

/** Drawn in the browser like the offer's PDF; the PDF library loads here, on the first download. */
export async function downloadListNoticePdf(quotation: Quotation): Promise<void> {
  const { renderListNoticePdf } = await import("../components/list-notice-pdf");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  const list = (quotation.price_list_id ?? "").replace(/[^\w-]/g, "");
  saveBlob(await renderListNoticePdf(quotation), `Actualizacion lista de precios ${list} ${today}`.replace(/\s+/g, " ").trim() + ".pdf");
}
