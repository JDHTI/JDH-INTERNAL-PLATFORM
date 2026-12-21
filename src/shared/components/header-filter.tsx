"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

import { cn } from "@/shared/lib/utils";

/** `prefix`: the column starts with the text. `words`: every word is in the column, any order. */
export type HeaderFilterMode = "prefix" | "words";

/** The words of a filterable header; each module brings its own from its texts file. */
export interface HeaderFilterTexts {
  /** How each mode reads inside the field: «empieza por», «contiene». */
  modes: Record<HeaderFilterMode, string>;
  /** The header at rest, as a button: «Filtrar por SKU». */
  filterBy: (label: string) => string;
  /** The field's accessible name, with the mode: «Filtrar por SKU, empieza por». */
  field: (label: string, mode: string) => string;
  /** The ✕: «Quitar el filtro de SKU». */
  clear: (label: string) => string;
}

/** The narrowest the open field gets: the label, a few characters and the mode must fit. */
const MIN_FIELD_WIDTH = 224;

/**
 * A column header that filters its column (DESIGN.md §7.3). At rest it reads like any header,
 * with a small magnifier; a click (or Enter) turns the cell into a text field in place, with the
 * column's name inside it and the mode after the text. With a value it reads «SKU: 1234» and a ✕.
 * The field takes a fixed width when it opens, so the grid does not move while typing.
 */
export default function HeaderFilter({
  label,
  mode,
  value,
  onChange,
  onCommit,
  texts,
  className,
}: {
  label: string;
  mode: HeaderFilterMode;
  value: string;
  /** `now`: query without waiting for the pause (the ✕). */
  onChange: (value: string, now?: boolean) => void;
  /** Enter: query now instead of waiting for the pause. */
  onCommit: () => void;
  texts: HeaderFilterTexts;
  className?: string;
}) {
  const [width, setWidth] = useState<number | null>(null);
  const cellRef = useRef<HTMLTableCellElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const editing = width !== null;
  const modeWord = texts.modes[mode];

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    // On a narrow screen the open field can start half off the scrolled table.
    cellRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [editing]);

  const open = () => {
    const cell = cellRef.current;
    // The cell's own width without its padding, never narrower than the field needs.
    const inner = cell ? cell.clientWidth - 24 : 0;
    setWidth(Math.max(inner, MIN_FIELD_WIDTH));
  };

  // Back to the header's button once it is on screen again.
  const close = (refocus: boolean) => {
    setWidth(null);
    if (refocus) requestAnimationFrame(() => buttonRef.current?.focus());
  };

  // `relative` keeps its sr-only words inside the button: positioned against the page, they
  // escape the table's horizontal scroll and widen the whole page on a phone.
  const trigger = cn(
    "relative inline-flex min-h-8 max-w-full items-center gap-1 rounded-sm font-semibold uppercase tracking-[0.06em] hover:text-text-primary max-md:min-h-11",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  );

  return (
    // While open it paints above a sticky column (a table's actions), which would cover its end.
    // Its name is the column's: without it a screen reader names every cell of the column after
    // the controls inside («Filtrar por SKU. 1234 Quitar el filtro de SKU»).
    <th scope="col" ref={cellRef} aria-label={label} className={cn("px-3 py-1", editing && "relative z-10", className)}>
      {editing ? (
        <div
          style={{ width }}
          className={cn(
            "flex h-8 items-center gap-2 rounded-md border border-ring bg-surface px-2 max-md:h-11",
            "focus-within:outline-solid focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
          )}
        >
          <span aria-hidden="true" className="shrink-0">
            {label}
          </span>
          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={value}
            aria-label={texts.field(label, modeWord)}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onCommit();
              } else if (event.key === "Escape") {
                event.preventDefault();
                close(true);
              }
            }}
            onBlur={() => close(false)}
            className="min-w-0 flex-1 bg-transparent text-sm font-normal normal-case tracking-normal text-text-primary outline-none"
          />
          <span aria-hidden="true" className="shrink-0 font-normal normal-case tracking-normal">
            {modeWord}
          </span>
        </div>
      ) : value ? (
        <span className="inline-flex max-w-full items-center gap-0.5">
          <button ref={buttonRef} type="button" onClick={open} title={texts.field(label, modeWord)} className={cn(trigger, "text-text-primary")}>
            <span className="sr-only normal-case">{texts.filterBy(label)}. </span>
            <span aria-hidden="true">{label}:</span>
            <span className="max-w-40 truncate font-normal normal-case tracking-normal text-sm">{value}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChange("", true);
              requestAnimationFrame(() => buttonRef.current?.focus());
            }}
            aria-label={texts.clear(label)}
            title={texts.clear(label)}
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-text-primary max-md:size-11",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            )}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </span>
      ) : (
        <button ref={buttonRef} type="button" onClick={open} title={texts.filterBy(label)} className={trigger}>
          {/* normal-case: the header's uppercase would reach the spoken name («FILTRAR POR SKU»). */}
          <span className="sr-only normal-case">{texts.filterBy(label)}</span>
          <span aria-hidden="true">{label}</span>
          <Search className="size-3 shrink-0 text-text-secondary" aria-hidden="true" />
        </button>
      )}
    </th>
  );
}
