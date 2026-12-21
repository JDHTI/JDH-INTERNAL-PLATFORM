"use client";

import * as React from "react";
import { ChevronDown, Search } from "lucide-react";

import { Input } from "@/shared/components/ui/input";
import { useDismissablePanel } from "@/shared/hooks/use-dismissable-panel";
import { cn } from "@/shared/lib/utils";

/** From this many options on, the panel gets a search box: scanning a long list by eye is slow. */
const SEARCH_FROM = 8;

const count = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A dropdown of checkboxes. Nothing ticked means "all": the filter is off, and
 * the trigger says so. The panel is a group of real checkboxes, so Tab, Space
 * and screen readers work as they do anywhere else; Escape and a click outside
 * close it (`useDismissablePanel`).
 *
 * With `onExcludedChange` it also works the other way round: «Marcar todos»
 * ticks every option and from then on unticking one leaves it out («todos
 * menos estos»), which is the short list to send when only a few go.
 */
export function MultiSelect({
  label,
  allLabel,
  allWord = "todas",
  options,
  value,
  onValueChange,
  excluded = null,
  onExcludedChange,
  counts,
  selectAll = false,
  id,
  className,
  disabled,
}: {
  /** The trigger's id, for a visible `<label htmlFor>` above it. */
  id?: string;
  /** What is being chosen, plural: "Categorías". Also the panel's accessible name. */
  label: string;
  /** The trigger's text when nothing is ticked: "Todas las categorías". */
  allLabel: string;
  /** "todos" or "todas", as the options' noun asks: «Ver todos», «se ven todas». */
  allWord?: "todos" | "todas";
  options: string[];
  value: string[];
  onValueChange: (value: string[]) => void;
  /** The options left out, once every one was ticked; `null` when the filter is not in that mode. */
  excluded?: string[] | null;
  /** Turns on «Marcar todos» and the exclusion mode; `null` turns it off. */
  onExcludedChange?: (excluded: string[] | null) => void;
  /** How many items each option has under the other filters, shown beside it. */
  counts?: ReadonlyMap<string, number>;
  /**
   * A first checkbox that ticks every option, to untick the few that do not go; with all of
   * them ticked it unticks them all. Not with `onExcludedChange`, which has «Marcar todos».
   */
  selectAll?: boolean;
  className?: string;
  disabled?: boolean;
}) {
  const panelId = React.useId();
  const { containerRef, triggerRef, isOpen, setIsOpen } = useDismissablePanel<HTMLDivElement>();
  const [query, setQuery] = React.useState("");
  const excluding = onExcludedChange !== undefined && excluded !== null;
  const selected = new Set(value);
  const left = new Set(excluded ?? []);
  const q = query.trim().toLowerCase();
  const shown = q === "" ? options : options.filter((option) => option.toLowerCase().includes(q));
  const isChecked = (option: string) => (excluding ? !left.has(option) : selected.has(option));
  const allTicked = options.length > 0 && options.every((option) => selected.has(option));

  const toggle = (option: string) => {
    // Keep the options' order, not the clicking order.
    if (excluding) {
      const next = new Set(left);
      if (!next.delete(option)) next.add(option);
      onExcludedChange(options.filter((item) => next.has(item)));
      return;
    }
    const next = new Set(selected);
    if (!next.delete(option)) next.add(option);
    onValueChange(options.filter((item) => next.has(item)));
  };
  const reset = () => {
    if (excluding) onExcludedChange(null);
    else onValueChange([]);
  };
  const markAll = () => {
    if (value.length > 0) onValueChange([]);
    onExcludedChange?.([]);
  };

  const leftOut = excluded ?? [];
  const active = excluding ? leftOut.length > 0 : value.length > 0;
  const summary = excluding
    ? leftOut.length === 0
      ? allLabel
      : // The count, not the name: supplier names are long and the trigger is narrow. The title names them.
        `${capitalize(allWord)} menos ${leftOut.length}`
    : value.length === 0
      ? allLabel
      : value.length === 1
        ? value[0]
        : `${label}: ${value.length}`;
  const title = excluding
    ? leftOut.length > 0
      ? `Sin ${leftOut.join(", ")}`
      : undefined
    : value.length > 1
      ? value.join(", ")
      : undefined;
  const status = excluding
    ? leftOut.length === 0
      ? allWord === "todos"
        ? "Todos marcados"
        : "Todas marcadas"
      : `${capitalize(allWord)} menos ${leftOut.length}`
    : value.length === 0
      ? `Sin filtro: se ven ${allWord}`
      : `${value.length} de ${options.length}`;
  const link =
    "rounded-sm font-medium text-text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11";

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled || options.length === 0}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => {
          setQuery("");
          setIsOpen(!isOpen);
        }}
        title={title}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-2.5 text-left text-sm",
          "transition-colors duration-150 hover:bg-canvas-subtle max-md:h-11",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:pointer-events-none disabled:opacity-50",
          // A filter that is on reads as on: the primary border, like a pressed chip.
          active ? "border-primary font-medium" : "border-border-control"
        )}
      >
        <span className="min-w-0 truncate">
          <span className="sr-only">{label}: </span>
          {summary}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-text-secondary", isOpen && "rotate-180")} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="group"
          aria-label={label}
          className="absolute left-0 top-full z-50 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border-control bg-surface p-1 shadow-lg"
        >
          {options.length >= SEARCH_FROM && (
            <div className="relative p-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Buscar en ${label.toLowerCase()}`}
                aria-label={`Buscar en ${label.toLowerCase()}`}
                autoFocus
                className="h-8 pl-8 max-md:h-11"
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-2 px-2 py-1 text-[13px] text-text-secondary">
            <span className="tabular-nums" aria-live="polite">{status}</span>
            <span className="flex items-center gap-3">
              {/* «Marcar todos» means every option, so it hides while a search narrows the list. */}
              {onExcludedChange && !excluding && q === "" && (
                <button type="button" onClick={markAll} className={link}>
                  Marcar {allWord}
                </button>
              )}
              {/* With every option ticked and none left out the filter is already off: nothing to undo. */}
              {active && (
                <button type="button" onClick={reset} className={link}>
                  Ver {allWord}
                </button>
              )}
            </span>
          </div>
          <ul className="max-h-64 overflow-y-auto">
            {/* Every option, so it hides while a search narrows the list, like «Marcar todos». */}
            {selectAll && !excluding && q === "" && (
              <li className="border-b border-border pb-1 mb-1">
                <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm font-medium hover:bg-canvas-subtle max-md:min-h-11">
                  <input
                    type="checkbox"
                    checked={allTicked}
                    ref={(box) => {
                      if (box) box.indeterminate = value.length > 0 && !allTicked;
                    }}
                    onChange={() => onValueChange(allTicked ? [] : [...options])}
                    className="size-4 shrink-0 accent-[var(--primary)]"
                  />
                  <span className="min-w-0 flex-1 truncate">Seleccionar {allWord}</span>
                </label>
              </li>
            )}
            {shown.map((option) => {
              const n = counts?.get(option);
              return (
                <li key={option}>
                  <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-canvas-subtle max-md:min-h-11">
                    <input
                      type="checkbox"
                      checked={isChecked(option)}
                      onChange={() => toggle(option)}
                      className="size-4 shrink-0 accent-[var(--primary)]"
                    />
                    <span className="min-w-0 flex-1 truncate" title={option}>{option}</span>
                    {n !== undefined && (
                      <span className="shrink-0 text-xs tabular-nums text-text-secondary">
                        {count.format(n)}
                        <span className="sr-only"> {n === 1 ? "elemento" : "elementos"}</span>
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-2 py-2 text-sm text-text-secondary">{allWord === "todos" ? "Ninguno coincide" : "Ninguna coincide"} con «{query.trim()}».</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
