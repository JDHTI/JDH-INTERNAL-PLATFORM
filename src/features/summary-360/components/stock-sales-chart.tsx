"use client";

import { useState } from "react";

import { toNumber } from "@/shared/lib/format";

import { formatMillions, formatMonth } from "../lib/format";
import type { Summary360 } from "../types/summary-360.types";

const WIDTH = 720;
const HEIGHT = 260;
const PAD = { top: 12, right: 16, bottom: 32, left: 64 };
const millions = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/** A round step for the axis: 1, 2 or 5 times a power of ten, about four ticks to the top. */
function niceStep(max: number): number {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const unit = rough / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

/**
 * The cost of sales of each month as bars and the closing stock as a line, on
 * one scale in millions of pesos: the stock sits well above a month's sales,
 * so the gap between the two is what the chart shows. The line breaks where a
 * month has no closing (the DWH lacks some cuts). Hovering or focusing a month
 * reads both figures.
 */
export default function StockSalesChart({ monthly }: { monthly: Summary360["monthly"] }) {
  const [active, setActive] = useState<number | null>(null);
  const points = monthly.map((item) => ({
    month: item.month,
    cost: toNumber(item.cost_of_sales) ?? 0,
    stock: toNumber(item.closing_stock),
  }));
  if (points.length === 0) return <p className="text-sm text-text-secondary">Sin meses en el período.</p>;

  const peak = Math.max(1, ...points.map((point) => Math.max(point.cost, point.stock ?? 0)));
  const step = niceStep(peak);
  const top = Math.ceil(peak / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
  const plotRight = WIDTH - PAD.right;
  const plotBottom = HEIGHT - PAD.bottom;
  const band = (plotRight - PAD.left) / points.length;
  const x = (index: number) => PAD.left + band * (index + 0.5);
  const y = (value: number) => PAD.top + (1 - value / top) * (plotBottom - PAD.top);
  const barWidth = Math.min(36, band * 0.6);
  const labelEvery = Math.max(1, Math.ceil(points.length / 12));

  // The line, cut into runs of months that have a closing.
  const runs: string[] = [];
  let run = "";
  points.forEach((point, index) => {
    if (point.stock === null) {
      if (run) runs.push(run);
      run = "";
      return;
    }
    run += `${run ? "L" : "M"} ${x(index)} ${y(point.stock)} `;
  });
  if (run) runs.push(run);
  const shown = active === null ? null : points[active];

  return (
    <figure className="space-y-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full text-text-secondary"
          role="img"
          aria-label="Inventario de cierre y venta a costo por mes, en millones de pesos"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={plotRight} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="currentColor" className="tabular-nums">
                ${millions.format(tick / 1_000_000)} M
              </text>
            </g>
          ))}
          {points.map((point, index) => (
            <rect
              key={point.month}
              x={x(index) - barWidth / 2}
              y={y(point.cost)}
              width={barWidth}
              height={Math.max(0, plotBottom - y(point.cost))}
              fill="currentColor"
              // Full text-secondary keeps the bars above 3:1 on the surface; the others fade a little on hover.
              opacity={active === null || active === index ? 1 : 0.7}
            />
          ))}
          {runs.map((path) => (
            <path key={path} d={path} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {points.map((point, index) =>
            point.stock === null ? null : (
              <circle
                key={point.month}
                cx={x(index)}
                cy={y(point.stock)}
                r={active === index ? 4.5 : 3}
                fill="var(--primary)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
            )
          )}
          {points.map((point, index) =>
            index % labelEvery === 0 || index === points.length - 1 ? (
              <text key={point.month} x={x(index)} y={plotBottom + 18} textAnchor="middle" fontSize={11} fill="currentColor" className="tabular-nums">
                {formatMonth(point.month)}
              </text>
            ) : null
          )}
          {points.map((point, index) => (
            <rect
              key={`hit-${point.month}`}
              x={x(index) - band / 2}
              y={PAD.top}
              width={band}
              height={plotBottom - PAD.top}
              fill="transparent"
              tabIndex={0}
              role="button"
              aria-label={`${formatMonth(point.month)}: venta a costo ${formatMillions(point.cost)}, inventario de cierre ${point.stock === null ? "sin dato" : formatMillions(point.stock)}`}
              className="outline-none focus-visible:stroke-[var(--ring)] focus-visible:[stroke-width:2]"
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
            />
          ))}
        </svg>
        {shown && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-surface-raised px-2 py-1 text-xs shadow-modal"
            style={{ left: `${(x(active) / WIDTH) * 100}%`, top: `${(y(Math.max(shown.cost, shown.stock ?? 0)) / HEIGHT) * 100}%`, marginTop: -10 }}
          >
            <span className="block text-text-secondary">{formatMonth(shown.month)}</span>
            <span className="block tabular-nums">Inventario de cierre {shown.stock === null ? "sin dato" : formatMillions(shown.stock)}</span>
            <span className="block tabular-nums">Venta a costo {formatMillions(shown.cost)}</span>
          </div>
        )}
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="block h-0.5 w-4 rounded-full bg-primary" aria-hidden="true" />
          Inventario de cierre
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="block size-3 rounded-[2px] bg-text-secondary" aria-hidden="true" />
          Venta a costo
        </span>
        {points.some((point) => point.stock === null) && <span>La línea se corta en los meses sin cierre de inventario.</span>}
      </figcaption>
    </figure>
  );
}
