"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import {
  formatChange,
  formatCount,
  formatPercent,
  formatPesos,
  formatPoints,
  formatSignedCount,
  shortPeriod,
  windowLabel,
} from "../lib/format";
import { monthPace, projectedClose, type MonthPace } from "../lib/pace";
import type { BudgetBoard } from "../types/commercial-budget.types";

type Tone = "success" | "danger" | "neutral";

const toneText: Record<Tone, string> = {
  success: "text-success",
  danger: "text-danger",
  neutral: "text-text-secondary",
};

/** A change with its arrow: the direction never rests on the color alone. */
function Delta({ value, text, good = (number) => number >= 0 }: { value: number | null; text: string; good?: (number: number) => boolean }) {
  const tone: Tone = value === null || value === 0 ? "neutral" : good(value) ? "success" : "danger";
  const Icon = value === null || value === 0 ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-semibold tabular-nums", toneText[tone])}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {text}
    </span>
  );
}

function Tile({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-lg border border-border bg-surface px-4 py-3", className)}>
      <h3 className="truncate text-[13px] font-normal text-text-secondary">{label}</h3>
      {children}
    </div>
  );
}

/**
 * The company figures as the filters leave them. The month's sale against its budget leads,
 * with the business-day pace marked on the bar; margin, customers, the other months and the
 * collection budget follow.
 */
export default function BudgetKpis({ board }: { board: BudgetBoard }) {
  const { totals, window } = board;
  const pace = monthPace(board.period.period);
  const net = toNumber(totals.current.net) ?? 0;
  const projection = pace ? projectedClose(net, pace) : null;
  // Comparing a month under way with a whole one only works on its projected close.
  const basis = projection ?? net;
  const lastYear = toNumber(totals.last_year.net);
  const average = toNumber(totals.average.net);
  const against = (other: number | null) => (other ? basis / other - 1 : null);
  const marginGap = toNumber(totals.derived.margin_gap);
  const customersGap = toNumber(totals.derived.customers_gap);
  const vsLastYear = against(lastYear);
  const vsAverage = against(average);

  return (
    <section aria-label="Cifras del mes" className="@container">
      <div className="grid gap-3">
        <SalesAgainstBudget board={board} pace={pace} projection={projection} />
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
          <Tile label="Margen del mes">
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPercent(totals.current.margin)}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-text-secondary">
              <Delta value={marginGap} text={formatPoints(totals.derived.margin_gap)} />
              <span>frente al ppto de {formatPercent(totals.budget_margin)}</span>
            </p>
          </Tile>
          <Tile label="Clientes con compra">
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCount(totals.current.customers)}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-text-secondary">
              <Delta value={customersGap} text={formatSignedCount(totals.derived.customers_gap)} />
              <span>frente al ppto de {formatCount(totals.budget_customers)}</span>
            </p>
          </Tile>
          <Tile label={projection !== null ? "Cierre proyectado contra" : "Venta del mes contra"}>
            <dl className="mt-1.5 space-y-1 text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-text-secondary">{shortPeriod(window.last_year)}</dt>
                <dd>
                  <Delta value={vsLastYear} text={formatChange(vsLastYear === null ? null : String(vsLastYear))} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-text-secondary">Promedio {windowLabel(window.previous)}</dt>
                <dd>
                  <Delta value={vsAverage} text={formatChange(vsAverage === null ? null : String(vsAverage))} />
                </dd>
              </div>
            </dl>
            <p className="mt-1 text-xs text-text-secondary">
              El ppto pide {formatChange(totals.derived.variation)} sobre {shortPeriod(window.last_year)}
            </p>
          </Tile>
          <Tile label="Recaudo presupuestado">
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPesos(totals.budget_collection)}</p>
          </Tile>
        </div>
      </div>
    </section>
  );
}

function SalesAgainstBudget({ board, pace, projection }: { board: BudgetBoard; pace: MonthPace | null; projection: number | null }) {
  const { totals } = board;
  const budget = toNumber(totals.budget_sales);
  const compliance = toNumber(totals.derived.compliance);
  const running = pace?.running ?? false;
  // The share of the budget the month should carry by now: the business days gone, or all of it once over.
  const expected = running && pace ? pace.share : board.period.is_finished ? 1 : null;
  const gap = compliance !== null && expected !== null ? compliance - expected : null;
  const tone: Tone = gap === null ? "neutral" : gap >= 0 ? "success" : "danger";
  const fill = compliance === null ? 0 : Math.min(Math.max(compliance, 0), 1);

  return (
    <Tile label="Venta del mes contra el presupuesto" className="px-5 py-4">
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="text-3xl font-semibold tabular-nums">{formatPesos(totals.current.net)}</p>
        <p className="text-sm text-text-secondary">
          {budget === null ? "Sin presupuesto de venta cargado" : `de ${formatPesos(totals.budget_sales)} presupuestados`}
        </p>
      </div>

      {budget !== null && (
        <>
          <div className="relative mt-4 h-3 rounded-full bg-canvas-subtle" aria-hidden="true">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",
                tone === "danger" ? "bg-danger" : tone === "success" ? "bg-success" : "bg-primary"
              )}
              style={{ width: `${fill * 100}%` }}
            />
            {running && pace && (
              // The pace mark: where the sale should be today.
              <div className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-text-primary" style={{ left: `calc(${pace.share * 100}% - 1px)` }} />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <p>
              <span className={cn("text-2xl font-semibold tabular-nums", tone === "neutral" ? "text-text-primary" : toneText[tone])}>
                {formatPercent(totals.derived.compliance)}
              </span>
              <span className="ml-1.5 text-[13px] text-text-secondary">cumplido</span>
            </p>
            {gap !== null && expected !== null && (
              <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-text-secondary">
                <Delta value={gap} text={formatPoints(String(gap))} />
                <span>
                  {running && pace
                    ? `${gap >= 0 ? "adelante" : "atrás"} del ritmo: ${formatPercent(String(expected))} a ${pace.elapsed} de ${pace.total} días hábiles`
                    : gap >= 0
                      ? "sobre el presupuesto al cierre"
                      : "por debajo del presupuesto al cierre"}
                </span>
              </p>
            )}
          </div>

          {projection !== null && (
            <p className="mt-2 text-[13px] text-text-secondary">
              Al ritmo de hoy cierra en <span className="font-semibold text-text-primary tabular-nums">{formatPesos(String(Math.round(projection)))}</span>
              {" "}({formatPercent(String(projection / budget))} del presupuesto).
            </p>
          )}
          {running && pace && pace.elapsed === 0 && (
            <p className="mt-2 text-[13px] text-text-secondary">El ritmo y la proyección empiezan después del primer día hábil.</p>
          )}
        </>
      )}
    </Tile>
  );
}
