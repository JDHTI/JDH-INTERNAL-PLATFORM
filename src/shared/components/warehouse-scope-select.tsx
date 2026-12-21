"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";

import { Input } from "@/shared/components/ui/input";
import { useDismissablePanel } from "@/shared/hooks/use-dismissable-panel";
import { cn } from "@/shared/lib/utils";

/** How SIESA groups a center's warehouses: main (BP), one-off requests (BSP) and promotional. */
export type WarehouseClass = "BP" | "BSP" | "PROMO";

/** An operation center as the panel lists it, with the warehouses of its groups. */
export interface ScopeCenter {
  code: string;
  name: string | null;
  regional_name?: string | null;
  warehouses?: { code: string; classification: WarehouseClass }[];
}

/** A whole group of a center's warehouses; the API opens it into its warehouses. */
export interface ScopeGroup {
  center_code: string;
  classification: WarehouseClass;
}

/** The centers by code (none is the «all» item) and the groups ticked inside them. */
export interface WarehouseScope {
  centers: string[];
  groups: ScopeGroup[];
}

/** From this many centers on, the panel gets a search box. */
const SEARCH_FROM = 8;

/** The groups in the order the panel lists them. */
export const WAREHOUSE_CLASS_ORDER: WarehouseClass[] = ["BP", "BSP", "PROMO"];

const GROUP_LABELS: Record<WarehouseClass, { full: string; short: string }> = {
  BP: { full: "Bodegas principales", short: "principales" },
  BSP: { full: "Bodegas solicitudes puntuales", short: "puntuales" },
  PROMO: { full: "Bodegas promocionales", short: "promocionales" },
};

/** "001:BP", the form the API takes a group in. */
export const scopeGroupKey = (group: ScopeGroup) => `${group.center_code}:${group.classification}`;

/** "001 · ANTIOQUIA": the code people know the center by, then its name. */
export const scopeCenterLabel = (center: Pick<ScopeCenter, "code" | "name">) =>
  center.name ? `${center.code} · ${center.name}` : center.code;

/** The groups a center has, each with its warehouses' codes. */
export function centerGroups(center: ScopeCenter): { classification: WarehouseClass; codes: string[] }[] {
  return WAREHOUSE_CLASS_ORDER.flatMap((classification) => {
    const codes = (center.warehouses ?? []).filter((warehouse) => warehouse.classification === classification).map((warehouse) => warehouse.code);
    return codes.length > 0 ? [{ classification, codes }] : [];
  });
}

/** A center's ticked groups, short: "principales, promocionales". */
function groupsText(scope: WarehouseScope, code: string): string {
  return WAREHOUSE_CLASS_ORDER.filter((classification) =>
    scope.groups.some((group) => group.center_code === code && group.classification === classification)
  )
    .map((classification) => GROUP_LABELS[classification].short)
    .join(", ");
}

/** The short form, by code, with each center's ticked groups: "001 · principales, promocionales; 003". */
export function scopeCodes(scope: WarehouseScope, allLabel: string): string {
  if (scope.centers.length === 0) return allLabel;
  return scope.centers
    .map((code) => {
      const groups = groupsText(scope, code);
      return groups ? `${code} · ${groups}` : code;
    })
    .join("; ");
}

/** "Todos", "001 · ANTIOQUIA" or "001 · ANTIOQUIA, 003 · CENTRO". */
export function scopeCentersLabel(codes: string[], centers: ScopeCenter[] | undefined, allLabel: string): string {
  if (codes.length === 0) return allLabel;
  const byCode = new Map((centers ?? []).map((center) => [center.code, center]));
  return codes.map((code) => (byCode.has(code) ? scopeCenterLabel(byCode.get(code)!) : code)).join(", ");
}

/**
 * One or more operation centers and, inside each ticked one, its warehouse groups
 * (principales, solicitudes puntuales, promocionales), never single warehouses. The first
 * item (`allLabel`) and the centers exclude each other: ticking it clears the centers, and
 * leaving no center ticked is that item again. A center left unticked takes its groups with
 * it. The panel is a group of real checkboxes, so Tab, Space and screen readers work as
 * anywhere else; Escape and a click outside close it. The quoter and «Cambios de precio»
 * share it; each brings its centers and what it adds per center.
 */
export function WarehouseScopeSelect({
  id,
  centers,
  value,
  onChange,
  allLabel,
  panelLabel,
  loading = false,
  unavailable,
  disabled = false,
  showRegional = false,
  centerExtra,
  note,
  live,
  panelClassName,
}: {
  id: string;
  centers: ScopeCenter[] | undefined;
  value: WarehouseScope;
  onChange: (scope: WarehouseScope) => void;
  allLabel: string;
  /** The panel's accessible name: «C.O. del costo». */
  panelLabel: string;
  loading?: boolean;
  /** When set, the centers could not be read: the trigger says it and stays off. */
  unavailable?: string;
  disabled?: boolean;
  /** The center's regional, muted at the end of its row, when its name does not already say it. */
  showRegional?: boolean;
  /** What a center's row adds after its name (the quoter marks the costliest). */
  centerExtra?: (center: ScopeCenter) => ReactNode;
  /** Under the list once a ticked center opens its groups. */
  note?: ReactNode;
  /** Announced to screen readers while the panel is open. */
  live?: string;
  /** Where the panel opens; by default under the trigger's left edge. */
  panelClassName?: string;
}) {
  const panelId = useId();
  const { containerRef, triggerRef, isOpen, setIsOpen } = useDismissablePanel<HTMLDivElement>();
  const [query, setQuery] = useState("");
  const options = centers ?? [];
  const selected = new Set(value.centers);
  const ticked = new Set(value.groups.map(scopeGroupKey));
  const q = query.trim().toLowerCase();
  const shown =
    q === ""
      ? options
      : options.filter((center) => `${scopeCenterLabel(center)} ${center.regional_name ?? ""}`.toLowerCase().includes(q));
  const all = value.centers.length === 0;
  const withWarehouses = options.some((center) => selected.has(center.code) && (center.warehouses?.length ?? 0) > 0);

  // Keep the master's order (centers by code, groups BP, BSP, PROMO), not the clicking order.
  const emit = (nextCenters: Set<string>, nextGroups: Set<string>) => {
    const chosen = options.filter((center) => nextCenters.has(center.code));
    onChange({
      centers: chosen.map((center) => center.code),
      groups: chosen.flatMap((center) =>
        centerGroups(center)
          .map((group) => ({ center_code: center.code, classification: group.classification }))
          .filter((group) => nextGroups.has(scopeGroupKey(group)))
      ),
    });
  };

  const toggleCenter = (code: string) => {
    const next = new Set(selected);
    if (!next.delete(code)) next.add(code);
    emit(next, ticked);
  };

  const toggleGroup = (key: string) => {
    const next = new Set(ticked);
    if (!next.delete(key)) next.add(key);
    emit(selected, next);
  };

  const groupsNote = value.centers.length === 1 && groupsText(value, value.centers[0]) ? ` · ${groupsText(value, value.centers[0])}` : "";
  const summary = loading
    ? "Cargando los C.O.…"
    : unavailable
      ? unavailable
      : value.centers.length > 1
        ? `${value.centers.length} C.O.: ${scopeCodes(value, allLabel)}`
        : `${scopeCentersLabel(value.centers, options, allLabel)}${groupsNote}`;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled || loading || unavailable !== undefined}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => {
          setQuery("");
          setIsOpen(!isOpen);
        }}
        title={value.centers.length > 1 || value.groups.length > 0 ? scopeCodes(value, allLabel) : undefined}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border-control bg-transparent px-2.5 text-left text-sm",
          "transition-colors duration-150 hover:bg-canvas-subtle max-md:h-11",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:pointer-events-none disabled:opacity-50"
        )}
      >
        <span className="min-w-0 truncate">{summary}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-text-secondary", isOpen && "rotate-180")} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="group"
          aria-label={panelLabel}
          className={cn(
            "absolute left-0 top-full z-50 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-md border border-border-control bg-surface p-1 shadow-lg",
            panelClassName
          )}
        >
          <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm font-medium hover:bg-canvas-subtle max-md:min-h-11">
            <input
              type="checkbox"
              checked={all}
              onChange={() => onChange({ centers: [], groups: [] })}
              className="size-4 shrink-0 accent-[var(--primary)]"
            />
            {allLabel}
          </label>
          <div className="mx-2 my-1 border-t border-border" />
          {options.length >= SEARCH_FROM && (
            <div className="relative p-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={showRegional ? "Código, nombre o regional" : "Código o nombre del C.O."}
                aria-label="Buscar un C.O."
                autoFocus
                className="h-8 pl-8 max-md:h-11"
              />
            </div>
          )}
          <ul className="max-h-80 overflow-y-auto">
            {shown.map((center) => {
              const groups = centerGroups(center);
              const open = selected.has(center.code) && groups.length > 0;
              const label = scopeCenterLabel(center);
              const regional = showRegional && center.regional_name && center.regional_name !== center.name ? center.regional_name : null;
              return (
                <li key={center.code}>
                  <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-canvas-subtle max-md:min-h-11">
                    <input
                      type="checkbox"
                      checked={selected.has(center.code)}
                      onChange={() => toggleCenter(center.code)}
                      className="size-4 shrink-0 accent-[var(--primary)]"
                    />
                    <span className="min-w-0 flex-1 truncate" title={regional ? `${label} · regional ${regional}` : label}>
                      {label}
                    </span>
                    {regional && <span className="shrink-0 text-xs text-text-secondary">{regional}</span>}
                    {centerExtra?.(center)}
                  </label>
                  {open && (
                    <div role="group" aria-label={`Bodegas de ${label}`} className="mb-1 ml-4 border-l border-border pl-2">
                      {groups.map((group) => {
                        const key = scopeGroupKey({ center_code: center.code, classification: group.classification });
                        const codes = group.codes.join(", ");
                        return (
                          <label
                            key={key}
                            className="flex min-h-7 cursor-pointer items-center gap-2 rounded-sm px-2 text-[13px] hover:bg-canvas-subtle max-md:min-h-11"
                          >
                            <input
                              type="checkbox"
                              checked={ticked.has(key)}
                              onChange={() => toggleGroup(key)}
                              className="size-4 shrink-0 accent-[var(--primary)]"
                            />
                            <span className="shrink-0">{GROUP_LABELS[group.classification].full}</span>
                            {/* Which warehouses the group opens into; the API keeps that breakdown. */}
                            <span className="min-w-0 flex-1 truncate text-right font-mono text-xs text-text-secondary" title={codes}>
                              {codes}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-2 py-2 text-sm text-text-secondary">Ningún C.O. coincide con «{query.trim()}».</li>}
          </ul>
          {withWarehouses && note && <div className="mx-2 mt-1 border-t border-border pt-1.5 pb-1 text-xs text-text-secondary">{note}</div>}
          {live !== undefined && (
            <p className="sr-only" aria-live="polite">
              {live}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
