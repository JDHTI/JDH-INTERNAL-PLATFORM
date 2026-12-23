"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

/** The table's fixed columns, left to right; the product column takes what they leave. */
export type ColumnKey = "pack" | "last" | "bounds" | "price" | "support" | "vat" | "consumption" | "final" | "qty" | "variation";

export const COLUMN_DEFAULTS: Record<ColumnKey, number> = {
  // «Unidad de empaque» on two lines in the header (API #229).
  pack: 92,
  last: 136,
  // Fits BI's "Costo más alto" beside a seven-digit price, and each price's margin chip (2026-11-23).
  bounds: 256,
  price: 128,
  support: 112,
  vat: 56,
  consumption: 104,
  final: 120,
  qty: 112,
  variation: 96,
};

const COLUMN_MIN: Record<ColumnKey, number> = {
  pack: 64,
  last: 104,
  bounds: 200,
  price: 104,
  support: 72,
  vat: 48,
  consumption: 80,
  final: 96,
  qty: 80,
  variation: 64,
};

/**
 * Columns of figures and fields, whose content must never spill: they stop where it starts to.
 * "Apoyo" is left out because its badge truncates with an ellipsis, so its full text is not a limit.
 */
const CONTENT_BOUND: ReadonlySet<ColumnKey> = new Set(["pack", "last", "bounds", "price", "vat", "consumption", "final", "qty", "variation"]);

/** The product column never gets narrower than this: its name has to stay readable. */
const PRODUCT_MIN = 176;
const STORAGE_KEY = "jdh-cotizador-columnas";

function load(): Record<ColumnKey, number> {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Record<ColumnKey, unknown>> | null;
    if (!stored) return COLUMN_DEFAULTS;
    const widths = { ...COLUMN_DEFAULTS };
    for (const key of Object.keys(COLUMN_DEFAULTS) as ColumnKey[]) {
      const value = stored[key];
      if (typeof value === "number" && Number.isFinite(value)) widths[key] = Math.max(COLUMN_MIN[key], Math.round(value));
    }
    return widths;
  } catch {
    return COLUMN_DEFAULTS;
  }
}

/**
 * The narrowest each fixed column can be without its figures or fields spilling
 * into the next one: its min-content width, read off the table as it is now. An
 * auto-layout table squeezed to nothing lays every column out at exactly that
 * width; the styles go back before the browser paints, so nothing flickers.
 */
function measureContent(table: HTMLTableElement, columns: ColumnKey[]): Partial<Record<ColumnKey, number>> {
  const cols = Array.from(table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col"));
  const header = table.tHead?.rows[0];
  if (!header || header.cells.length !== cols.length) return {};
  const first = cols.length - columns.length;
  const saved = {
    layout: table.style.tableLayout,
    width: table.style.width,
    minWidth: table.style.minWidth,
    cols: cols.map((col) => col.style.width),
  };
  table.style.tableLayout = "auto";
  table.style.width = "0";
  table.style.minWidth = "0";
  for (const col of cols) col.style.width = "0";
  const fit: Partial<Record<ColumnKey, number>> = {};
  columns.forEach((key, index) => {
    fit[key] = Math.ceil(header.cells[first + index].getBoundingClientRect().width);
  });
  table.style.tableLayout = saved.layout;
  table.style.width = saved.width;
  table.style.minWidth = saved.minWidth;
  cols.forEach((col, index) => {
    col.style.width = saved.cols[index];
  });
  return fit;
}

function save(widths: Record<ColumnKey, number>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(widths));
  } catch {
    // Private mode or blocked storage: the widths still hold for this visit.
  }
}

/** Where a column stops: its content, for figures and fields. A width already under it only stops shrinking. */
function floorOf(key: ColumnKey, width: number, content: Partial<Record<ColumnKey, number>>) {
  return Math.max(COLUMN_MIN[key], Math.min(CONTENT_BOUND.has(key) ? (content[key] ?? 0) : 0, width));
}

const total = (columns: ColumnKey[], widths: Record<ColumnKey, number>) => columns.reduce((sum, key) => sum + widths[key], 0);

const same = (columns: ColumnKey[], a: Record<ColumnKey, number>, b: Record<ColumnKey, number>) => columns.every((key) => a[key] === b[key]);

/**
 * The chosen widths as they can be shown: no column of figures under its content (one narrowed
 * while it only had dashes would spill once it gets a price), and what does not fit in `space`
 * taken out of the columns in proportion to what each has over its floor.
 */
function fitTo(
  space: number,
  columns: ColumnKey[],
  chosen: Record<ColumnKey, number>,
  content: Partial<Record<ColumnKey, number>>
): Record<ColumnKey, number> {
  const next = { ...chosen };
  for (const key of columns) if (CONTENT_BOUND.has(key)) next[key] = Math.max(chosen[key], content[key] ?? 0);
  const spare = (key: ColumnKey) => next[key] - floorOf(key, next[key], content);
  const available = columns.reduce((sum, key) => sum + spare(key), 0);
  const excess = total(columns, next) - space;
  if (excess <= 0 || available <= 0) return next;
  const share = Math.min(1, excess / available);
  for (const key of columns) next[key] = Math.floor(next[key] - spare(key) * share);
  return next;
}

/**
 * Column widths the person adjusts by moving the dividers, remembered in this
 * browser (a per-person convenience, not shared state).
 *
 * The same widths have to serve a large monitor and a small laptop, so what is
 * shown is fitted to the table's room: when the product column would drop under
 * PRODUCT_MIN, the others give up what they have over their content. The saved
 * widths stay as they were. If even that is not enough, `overflows` says the
 * table must scroll sideways; `tableMin` keeps the product column readable then.
 *
 * Moving the divider between two fixed columns trades width between them; once
 * the right one is as narrow as it gets, widening the left one takes from the
 * product column, never below PRODUCT_MIN. The divider after the product
 * column trades with the first fixed column. A column of figures or fields
 * never gets narrower than its content (prices, margins, the input), measured
 * when a divider starts to move. Moving one keeps the widths on screen.
 *
 * `rows` identifies what the table lists: other rows or prices can need wider columns.
 */
export function useColumnWidths(columns: ColumnKey[], fixedExtra: number, rows: string) {
  // The table only renders in the browser, once the quotation has loaded (the server sends the
  // skeleton), so the saved widths can be read on the first render without a hydration mismatch.
  const [chosen, setChosen] = useState<Record<ColumnKey, number>>(() => (typeof window === "undefined" ? COLUMN_DEFAULTS : load()));
  /** The table's room and what its content needs; null until measured, or while it shows as cards. */
  const [room, setRoom] = useState<{ width: number; content: Partial<Record<ColumnKey, number>> } | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const drag = useRef<{ boundary: number; x: number; start: Record<ColumnKey, number>; moved: boolean } | null>(null);
  const fit = useRef<Partial<Record<ColumnKey, number>>>({});

  // Before paint, so the table never shows with the product column squeezed.
  useLayoutEffect(() => {
    const table = tableRef.current;
    const box = table?.parentElement;
    if (!table || !box) return;
    let measured = -1;
    const update = () => {
      const width = box.clientWidth;
      if (width === measured) return;
      measured = width;
      setRoom(width === 0 ? null : { width, content: measureContent(table, columns) });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, [columns, rows]);

  const widths = useMemo(
    () => (room ? fitTo(room.width - fixedExtra - PRODUCT_MIN, columns, chosen, room.content) : chosen),
    [columns, fixedExtra, chosen, room]
  );
  const tableMin = total(columns, widths) + fixedExtra + PRODUCT_MIN;
  const overflows = room !== null && tableMin > room.width;

  const measure = () => {
    if (tableRef.current) fit.current = measureContent(tableRef.current, columns);
  };

  /** `boundary` 0 is the divider after the product column; n is between columns n-1 and n. */
  const move = useCallback(
    (boundary: number, dx: number, from: Record<ColumnKey, number>) => {
      const floor = (key: ColumnKey) => floorOf(key, from[key], fit.current);
      const room = (key: ColumnKey) => Math.max(0, from[key] - floor(key));
      const table = tableRef.current?.clientWidth ?? 0;
      const used = total(columns, from) + fixedExtra;
      // What the product column can give before reaching its own minimum.
      const slack = Math.max(0, table - used - PRODUCT_MIN);
      const next = { ...from };
      if (boundary === 0) {
        const first = columns[0];
        // Moving it right narrows the first column and widens the product.
        next[first] = Math.min(from[first] + slack, Math.max(floor(first), from[first] - dx));
      } else if (dx < 0) {
        // Narrowing the left column: the right one takes what it gives.
        const left = columns[boundary - 1];
        const give = Math.min(-dx, room(left));
        next[left] = from[left] - give;
        next[columns[boundary]] = from[columns[boundary]] + give;
      } else {
        // Widening the left column: first from the right one, down to its content, then from the
        // product, so a divider still moves when its neighbor is already as narrow as it gets.
        const left = columns[boundary - 1];
        const right = columns[boundary];
        const fromRight = Math.min(dx, room(right));
        const fromProduct = Math.min(dx - fromRight, slack);
        next[left] = from[left] + fromRight + fromProduct;
        next[right] = from[right] - fromRight;
      }
      return next;
    },
    [columns, fixedExtra]
  );

  const startDrag = (boundary: number, event: React.PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    measure();
    drag.current = { boundary, x: event.clientX, start: widths, moved: false };
  };

  const onDrag = (event: React.PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current) return;
    const next = move(current.boundary, event.clientX - current.x, current.start);
    // A click, or a column with nothing to give, must not replace the chosen widths with the fitted ones.
    if (!current.moved && same(columns, next, current.start)) return;
    current.moved = true;
    setChosen(next);
  };

  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (current.moved) save(chosen);
  };

  /** Arrow keys move the divider 8px (32px with Shift); Enter puts every column back. */
  const onKey = (boundary: number, event: React.KeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 32 : 8;
    let next: Record<ColumnKey, number> | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") measure();
    if (event.key === "ArrowLeft") next = move(boundary, -step, widths);
    else if (event.key === "ArrowRight") next = move(boundary, step, widths);
    else if (event.key === "Enter") next = COLUMN_DEFAULTS;
    if (!next) return;
    event.preventDefault();
    if (event.key !== "Enter" && same(columns, next, widths)) return;
    setChosen(next);
    save(next);
  };

  const reset = () => {
    setChosen(COLUMN_DEFAULTS);
    save(COLUMN_DEFAULTS);
  };

  return { widths, tableMin, overflows, tableRef, startDrag, onDrag, endDrag, onKey, reset, min: COLUMN_MIN };
}
