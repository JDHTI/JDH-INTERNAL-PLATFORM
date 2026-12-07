"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { cn } from "@/shared/lib/utils";

import { SEGMENT_ORDER } from "../lib/format";
import type { Segment, WarehouseOption } from "../types/inventory.types";

export interface WarehouseChoice {
  segments: Segment[];
  warehouses: string[];
}

/**
 * The warehouses counted: whole segments (BP, BSP, Promocionales, Otras) from
 * the chips, and single warehouses of any segment from the list under them.
 * A segment taken whole shows all its warehouses checked; unchecking one keeps
 * the rest as single warehouses, and checking every one makes it whole again.
 * Something always stays chosen: with nothing there is no stock to count.
 */
export default function WarehousePicker({
  value,
  options,
  labels,
  co,
  onChange,
}: {
  value: WarehouseChoice;
  options: WarehouseOption[];
  labels: Record<Segment, string>;
  /** The C.O. chosen above: the list shows only its warehouses. */
  co: string;
  onChange: (next: WarehouseChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const codesOf = (segment: Segment) => options.filter((store) => store.segment === segment).map((store) => store.code);

  const commit = (next: WarehouseChoice) => {
    if (next.segments.length === 0 && next.warehouses.length === 0) return;
    onChange({ segments: SEGMENT_ORDER.filter((segment) => next.segments.includes(segment)), warehouses: next.warehouses });
  };

  const toggleSegment = (segment: Segment) => {
    const codes = new Set(codesOf(segment));
    const singles = value.warehouses.filter((code) => !codes.has(code));
    // On: the whole segment replaces its single warehouses. Off: the segment and its singles go.
    commit(value.segments.includes(segment) ? { segments: value.segments.filter((item) => item !== segment), warehouses: singles } : { segments: [...value.segments, segment], warehouses: singles });
  };

  const toggleWarehouse = (store: WarehouseOption) => {
    const segment = store.segment;
    if (value.segments.includes(segment)) {
      // Out of a whole segment: the segment's other warehouses stay, one by one.
      const rest = codesOf(segment).filter((code) => code !== store.code);
      commit({ segments: value.segments.filter((item) => item !== segment), warehouses: [...value.warehouses, ...rest] });
      return;
    }
    const chosen = value.warehouses.includes(store.code) ? value.warehouses.filter((code) => code !== store.code) : [...value.warehouses, store.code];
    const codes = codesOf(segment);
    if (codes.length > 0 && codes.every((code) => chosen.includes(code))) {
      commit({ segments: [...value.segments, segment], warehouses: chosen.filter((code) => !codes.includes(code)) });
    } else {
      commit({ segments: value.segments, warehouses: chosen });
    }
  };

  const singlesIn = (segment: Segment) => {
    const codes = new Set(codesOf(segment));
    return value.warehouses.filter((code) => codes.has(code)).length;
  };
  const only = value.segments.length + value.warehouses.length === 1;

  return (
    <fieldset className="space-y-1">
      <legend className="text-xs font-medium text-text-secondary">Bodegas</legend>
      <div className="flex flex-wrap items-center gap-2">
        {SEGMENT_ORDER.map((segment) => {
          const whole = value.segments.includes(segment);
          const singles = singlesIn(segment);
          return (
            <ToggleChip
              key={segment}
              active={whole}
              onClick={() => toggleSegment(segment)}
              count={!whole && singles > 0 ? singles : undefined}
              title={
                whole && only
                  ? "Debe quedar al menos una bodega"
                  : whole
                    ? `Todas las bodegas ${labels[segment]}`
                    : singles > 0
                      ? `${singles} ${singles === 1 ? "bodega elegida" : "bodegas elegidas"}; un clic toma el grupo completo`
                      : `Tomar todas las bodegas ${labels[segment]}`
              }
            >
              {labels[segment]}
            </ToggleChip>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={panelId}
          disabled={options.length === 0}
          className="inline-flex min-h-8 items-center gap-1 rounded-sm px-1 text-sm underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:text-text-secondary max-md:min-h-11"
        >
          Elegir bodegas
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div id={panelId} className="mt-2 grid gap-4 rounded-lg border border-border bg-canvas-subtle p-3 sm:grid-cols-2 xl:grid-cols-4">
          {SEGMENT_ORDER.map((segment) => {
            const stores = options.filter((store) => store.segment === segment && (co === "" || store.co === co));
            const whole = value.segments.includes(segment);
            return (
              <fieldset key={segment} className="min-w-0 space-y-1.5">
                <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  {labels[segment]} {whole && <span className="font-normal normal-case tracking-normal">· todas</span>}
                </legend>
                {stores.length === 0 ? (
                  <p className="text-xs text-text-secondary">{co ? "Ninguna en este C.O." : "Ninguna."}</p>
                ) : (
                  <ul className="max-h-56 space-y-0.5 overflow-y-auto pr-1">
                    {stores.map((store) => {
                      const checked = whole || value.warehouses.includes(store.code);
                      return (
                        <li key={store.code}>
                          <label className="flex cursor-pointer items-start gap-2 rounded-sm py-0.5 text-sm hover:bg-surface max-md:min-h-11 max-md:items-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={checked && only && !whole}
                              onChange={() => toggleWarehouse(store)}
                              className="mt-0.5 size-4 shrink-0 accent-[var(--primary)] max-md:mt-0"
                            />
                            <span className="min-w-0">
                              <span className="font-mono text-xs">{store.code}</span> {store.name}
                              {(!store.has_stock || !store.active || co === "") && (
                                <span className="block text-xs text-text-secondary">
                                  {[co === "" && store.co ? `C.O. ${store.co}` : null, !store.has_stock ? "sin inventario hoy" : null, !store.active ? "inactiva" : null]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </fieldset>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
