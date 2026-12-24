"use client";

import { useState } from "react";

import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { formatKg, formatMonth, formatScore } from "../lib/format";
import type { IndicatorFigures, IndicatorMonth } from "../types/sig-formats.types";

type PctKey = "aprovechable_pct" | "relleno_sanitario_pct" | "incineracion_pct" | "otro_sistema_pct" | "sin_indicador_pct";
type KgKey = Extract<keyof IndicatorFigures, `${string}_kg`>;

/** The sheet's four indicators, with what goes into each and the figure it comes from. */
export const DESTINATIONS: { pct: PctKey; kg: KgKey; label: string; short: string; what: string }[] = [
  { pct: "aprovechable_pct", kg: "aprovechable_kg", label: "Aprovechable (reciclaje)", short: "Aprovechable", what: "Residuos aprovechables" },
  { pct: "relleno_sanitario_pct", kg: "total_no_aprovechable_kg", label: "Relleno sanitario", short: "Relleno", what: "No aprovechables, con los orgánicos" },
  { pct: "incineracion_pct", kg: "biosanitario_kg", label: "Incineración", short: "Incineración", what: "Biosanitarios" },
  { pct: "otro_sistema_pct", kg: "raee_kg", label: "Otro sistema", short: "Otro sistema", what: "RAEE: aparatos, baterías, bombillos, lámparas y pilas" },
];

function DestinationRow({ label, what, pct, kg, muted = false }: { label: string; what: string; pct: string | null; kg: string; muted?: boolean }) {
  return (
    <li className="space-y-1.5">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0">
          <span className="font-medium">{label}</span>
          <span className="block text-[13px] text-text-secondary">{what}</span>
        </span>
        <span className="tabular shrink-0 text-right">
          <span className="block text-base font-semibold">{formatScore(pct) ?? "Sin dato"}</span>
          <span className="block text-[13px] text-text-secondary">{formatKg(kg)}</span>
        </span>
      </span>
      <span className="block h-2 overflow-hidden rounded-r-sm bg-canvas-subtle" aria-hidden="true">
        <span
          className={cn("block h-full rounded-r-sm", muted ? "bg-text-disabled" : "bg-text-primary")}
          style={{ width: `${Math.min(100, toNumber(pct) ?? 0)}%` }}
        />
      </span>
    </li>
  );
}

/**
 * Where the waste ends up, each destination as a bar on the same 0 to 100 % scale with its figure
 * written: five parts, some tiny, that a doughnut would hide. The one without an indicator goes
 * apart and says so, because it is why the four do not add up to 100.
 */
export function DestinationBars({ totals }: { totals: IndicatorFigures }) {
  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {DESTINATIONS.map((item) => (
          <DestinationRow key={item.pct} label={item.label} what={item.what} pct={totals[item.pct]} kg={totals[item.kg]} />
        ))}
      </ul>
      {(toNumber(totals.sin_indicador_pct) ?? 0) > 0 && (
        <ul className="border-t border-border pt-4">
          <DestinationRow
            muted
            label="Especiales y químicos"
            what="Sin indicador en la hoja del SIG: por eso los cuatro de arriba no suman 100 %"
            pct={totals.sin_indicador_pct}
            kg={totals.total_especiales_quimicos_kg}
          />
        </ul>
      )}
    </div>
  );
}

/** The next month of «2026-12» is «2027-01». */
function nextMonth(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`;
}

/** Round steps for the axis: 1, 2 or 5 times a power of ten, about four of them. */
function axisStep(max: number): number {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((factor) => factor * power).find((step) => step >= rough) ?? rough;
}

const shortMonth = new Intl.DateTimeFormat("es-CO", { month: "short" });
const axisFigure = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/**
 * How much waste each month and how much of it was recycled: one bar per month from zero, its
 * recycled part dark. A month nobody weighed in keeps its place, empty. Pointing at, focusing or
 * tapping a month reads it above the bars; the table under the chart has every figure.
 */
export function MonthlyBars({ months }: { months: IndicatorMonth[] }) {
  const [active, setActive] = useState<string | null>(null);
  const byMonth = new Map(months.map((item) => [item.month, item]));
  const names = [...byMonth.keys()].sort();
  const span: string[] = [];
  for (let month = names[0]; month !== undefined && month <= names[names.length - 1]; month = nextMonth(month)) span.push(month);

  const bars = span.map((month) => {
    const figures = byMonth.get(month);
    return { month, total: toNumber(figures?.total_kg) ?? 0, recycled: toNumber(figures?.aprovechable_kg) ?? 0, pct: figures?.aprovechable_pct ?? null };
  });
  const max = Math.max(...bars.map((bar) => bar.total));
  if (bars.length === 0 || max <= 0) return null;
  const step = axisStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
  const shown = bars.find((bar) => bar.month === active) ?? bars[bars.length - 1];

  return (
    <figure className="space-y-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[13px]">
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-text-primary" aria-hidden="true" />
            Aprovechable
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-text-disabled" aria-hidden="true" />
            Lo demás
          </span>
        </span>
        <span className="tabular" aria-live="polite">
          <span className="text-text-secondary">{formatMonth(shown.month)}: </span>
          {shown.total === 0 ? "sin aforos" : `${formatKg(shown.total)}, ${formatScore(shown.pct) ?? "0 %"} aprovechable`}
        </span>
      </figcaption>
      <div className="flex gap-2">
        <div className="tabular relative h-44 w-14 shrink-0 text-right text-[11px] text-text-secondary" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>
              {axisFigure.format(tick)}
              {tick === top && " kg"}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:thin]">
          <div className="relative" style={{ minWidth: `${bars.length * 1.5}rem` }}>
            {ticks.map((tick) => (
              <span
                key={tick}
                className="pointer-events-none absolute inset-x-0 border-t border-border"
                style={{ top: `${(1 - tick / top) * 11}rem` }}
                aria-hidden="true"
              />
            ))}
            <ul className="relative flex" onMouseLeave={() => setActive(null)}>
              {bars.map((bar) => (
                <li key={bar.month} className="min-w-0 flex-1">
                  <button
                    type="button"
                    onMouseEnter={() => setActive(bar.month)}
                    onFocus={() => setActive(bar.month)}
                    onClick={() => setActive(bar.month)}
                    aria-label={`${formatMonth(bar.month)}: ${bar.total === 0 ? "sin aforos" : `${formatKg(bar.total)}, ${formatScore(bar.pct) ?? "0 %"} aprovechable`}`}
                    className={cn(
                      "block w-full rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      active === bar.month && "bg-primary-subtle"
                    )}
                  >
                    <span className="flex h-44 flex-col items-center justify-end gap-0.5" aria-hidden="true">
                      <span
                        className="w-3/5 max-w-6 rounded-t-[4px] bg-text-disabled"
                        style={{ height: `${((bar.total - bar.recycled) / top) * 100}%` }}
                      />
                      <span
                        className={cn("w-3/5 max-w-6 bg-text-primary", bar.recycled >= bar.total && "rounded-t-[4px]")}
                        style={{ height: `${(bar.recycled / top) * 100}%` }}
                      />
                    </span>
                    <span className="block pt-1 text-center text-[11px] text-text-secondary" aria-hidden="true">
                      {shortMonth.format(new Date(Number(bar.month.slice(0, 4)), Number(bar.month.slice(5)) - 1, 1)).replace(".", "")}
                      {(bar === bars[0] || bar.month.endsWith("-01")) && <span className="block">{bar.month.slice(0, 4)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </figure>
  );
}
