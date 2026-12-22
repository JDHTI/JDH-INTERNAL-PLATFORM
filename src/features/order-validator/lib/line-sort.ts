import type { OrderLine } from "../types/order-validator.types";
import { lineOrderMargin } from "./format";

/** How the lines inside every open order are sorted; «default» is the API's order, the lines without support first. */
export type LineSort = "default" | "margin_asc" | "margin_desc";

/** For the phone, where the lines have no column headers to sort from. */
export const LINE_SORT_OPTIONS: { value: LineSort; label: string }[] = [
  { value: "default", label: "Ordenar líneas: sin apoyo primero" },
  { value: "margin_asc", label: "Ordenar líneas: margen, menor a mayor" },
  { value: "margin_desc", label: "Ordenar líneas: margen, mayor a menor" },
];

/** Anything stored that is not one of the sorts falls back to the default. */
export const parseLineSort = (stored: unknown): LineSort | null =>
  LINE_SORT_OPTIONS.some((option) => option.value === stored) ? (stored as LineSort) : null;

/**
 * The lines by «Margen en pedido», the main figure of the column. The ones without a margin go
 * last either way, and ties keep the order they came in. Never touches the array it gets: it is
 * the query's.
 */
export function sortLines(lines: OrderLine[], sort: LineSort): OrderLine[] {
  if (sort === "default") return lines;
  const sign = sort === "margin_asc" ? 1 : -1;
  return lines
    .map((line) => ({ line, margin: lineOrderMargin(line) }))
    .sort((a, b) => {
      if (a.margin === null || b.margin === null) return Number(a.margin === null) - Number(b.margin === null);
      return sign * (a.margin - b.margin);
    })
    .map(({ line }) => line);
}
