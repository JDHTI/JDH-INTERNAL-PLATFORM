"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { toNumber, type Decimal } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import {
  formatChange,
  formatCount,
  formatPercent,
  formatPesos,
  formatPoints,
  formatSignedCount,
  formatSignedPesos,
  shortPeriod,
  windowLabel,
} from "../lib/format";
import { monthPace, projectedClose, type MonthPace } from "../lib/pace";
import type { BudgetBoard } from "../types/commercial-budget.types";

/** What the sale, margin and customers cards need of a month. */
export type BudgetFigures = Pick<BudgetBoard, "period" | "totals">;

type Tone = "success" | "danger" | "neutral";

const toneText: Record<Tone, string> = {
  success: "text-success",
  danger: "text-danger",
  neutral: "text-text-secondary",
};

const toneFill: Record<Tone, string> = {
  success: "bg-success",
  danger: "bg-danger",
  neutral: "bg-primary",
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

/** Progress against the budget, filled up to 100 %, with the business-day pace marked when given. */
function Bar({ compliance, tone, pace, className }: { compliance: number | null; tone: Tone; pace?: number | null; className?: string }) {
  const fill = compliance === null ? 0 : Math.min(Math.max(compliance, 0), 1);
  return (
    <div className={cn("relative rounded-full bg-canvas-subtle", className)} aria-hidden="true">
      <div
        className={cn("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none", toneFill[tone])}
        style={{ width: `${fill * 100}%` }}
      />
      {pace !== null && pace !== undefined && (
        // The pace mark: where the figure should be today.
        <div className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-text-primary" style={{ left: `calc(${pace * 100}% - 1px)` }} />
      )}
    </div>
  );
}

/** «95,29 % cumplido», in the bar's color. */
function Compliance({ value, tone, large = false }: { value: Decimal | null | undefined; tone: Tone; large?: boolean }) {
  return (
    <p>
      <span className={cn("font-semibold tabular-nums", large ? "text-2xl" : "text-base", tone === "neutral" ? "text-text-primary" : toneText[tone])}>
        {formatPercent(value)}
      </span>
      <span className="ml-1.5 text-[13px] text-text-secondary">cumplido</span>
    </p>
  );
}

/**
 * The share of the budget the month should carry by now: the business days gone while it runs,
 * all of it once over, nothing to compare in a month still ahead.
 */
function expectedShare(pace: MonthPace | null, finished: boolean): number | null {
  if (pace?.running) return pace.share;
  return finished ? 1 : null;
}

/** Ahead of the pace (or over the budget once closed) is green; behind is red. */
function paceTone(compliance: number | null, expected: number | null): Tone {
  if (compliance === null || expected === null) return "neutral";
  return compliance - expected >= 0 ? "success" : "danger";
}

/**
 * The company figures as the filters leave them. The month's sale against its budget leads,
 * with the business-day pace marked on the bar; margin, customers and collection follow, each
 * with its gap and its compliance, and the sale against the other months.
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
  const vsLastYear = against(lastYear);
  const vsAverage = against(average);

  return (
    <section aria-label="Cifras del mes" className="@container">
      <div className="grid gap-3">
        <SalesAgainstBudget board={board} />
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
          <MarginTile board={board} />
          <CustomersTile board={board} />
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
          <CollectionTile board={board} pace={pace} />
        </div>
      </div>
    </section>
  );
}

/** The month's margin against its budget. Seguimiento de ventas shows it too. */
export function MarginTile({ board }: { board: BudgetFigures }) {
  const { totals } = board;
  const compliance = toNumber(totals.derived.margin_compliance ?? null);
  return (
    <BudgetTile
      label="Margen del mes"
      value={formatPercent(totals.current.margin)}
      gap={<Delta value={toNumber(totals.derived.margin_gap)} text={formatPoints(totals.derived.margin_gap)} />}
      budget={totals.budget_margin === null ? null : `frente al ppto de ${formatPercent(totals.budget_margin)}`}
      noBudget="Sin presupuesto de margen cargado"
      compliance={totals.derived.margin_compliance}
      // A margin is a ratio, not a sum that grows with the month: it meets the budget or not.
      tone={compliance === null ? "neutral" : compliance >= 1 ? "success" : "danger"}
    />
  );
}

/** The customers who bought against their budget. Seguimiento de ventas shows it too. */
export function CustomersTile({ board }: { board: BudgetFigures }) {
  const { totals } = board;
  const compliance = toNumber(totals.derived.customers_compliance ?? null);
  const running = monthPace(board.period.period)?.running ?? false;
  return (
    <BudgetTile
      label="Clientes con compra"
      value={formatCount(totals.current.customers)}
      gap={<Delta value={toNumber(totals.derived.customers_gap)} text={`${formatSignedCount(totals.derived.customers_gap)} clientes`} />}
      budget={totals.budget_customers === null ? null : `frente al ppto de ${formatCount(totals.budget_customers)}`}
      noBudget="Sin presupuesto de clientes cargado"
      compliance={totals.derived.customers_compliance}
      // Customers add up during the month: short of the budget is red only once it is over.
      tone={compliance === null ? "neutral" : compliance >= 1 ? "success" : running ? "neutral" : "danger"}
    />
  );
}

/** Margin or customers: the figure, its gap against the budget and how much of it is met. */
function BudgetTile({
  label,
  value,
  gap,
  budget,
  noBudget,
  compliance,
  tone,
}: {
  label: string;
  value: string;
  gap: React.ReactNode;
  /** «frente al ppto de 18,00 %», or null without a budget. */
  budget: string | null;
  noBudget: string;
  compliance: Decimal | null | undefined;
  tone: Tone;
}) {
  return (
    <Tile label={label}>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {budget === null ? (
        <p className="mt-1 text-[13px] text-text-secondary">{noBudget}</p>
      ) : (
        <>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-text-secondary">
            {gap}
            <span>{budget}</span>
          </p>
          <Bar compliance={toNumber(compliance ?? null)} tone={tone} className="mt-3 h-2" />
          <div className="mt-2">
            <Compliance value={compliance} tone={tone} />
          </div>
        </>
      )}
    </Tile>
  );
}

/**
 * The cash received against its budget, paced by business days like the sale. A month whose
 * collection is not copied yet (an old one, or one closed before it was) shows the budget only.
 */
function CollectionTile({ board, pace }: { board: BudgetBoard; pace: MonthPace | null }) {
  const { totals } = board;
  const collection = totals.current.collection ?? null;
  const budget = toNumber(totals.budget_collection);
  const compliance = toNumber(totals.derived.collection_compliance ?? null);
  const running = pace?.running ?? false;
  const expected = expectedShare(pace, board.period.is_finished);
  const tone = paceTone(compliance, expected);

  if (collection === null) {
    return (
      <Tile label="Recaudo del mes">
        <p className="mt-1 text-[13px] text-text-secondary">Recaudo aún no copiado</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPesos(totals.budget_collection)}</p>
        <p className="text-[13px] text-text-secondary">{budget === null ? "Sin presupuesto de recaudo cargado" : "presupuestados"}</p>
      </Tile>
    );
  }

  const gap = toNumber(totals.derived.collection_gap ?? null);
  return (
    <Tile label="Recaudo del mes">
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPesos(collection)}</p>
      <p className="text-[13px] text-text-secondary">
        {budget === null ? "Sin presupuesto de recaudo cargado" : `de ${formatPesos(totals.budget_collection)} presupuestados`}
      </p>
      {budget !== null && (
        <>
          <Bar compliance={compliance} tone={tone} pace={running && pace ? pace.share : null} className="mt-3 h-2" />
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <Compliance value={totals.derived.collection_compliance} tone={tone} />
            <span className="text-[13px]">
              <Delta value={gap} text={formatSignedPesos(totals.derived.collection_gap)} />
            </span>
          </div>
          {running && pace && compliance !== null && pace.elapsed > 0 && (
            <p className="mt-1 text-xs text-text-secondary">
              {compliance >= pace.share ? "Adelante" : "Atrás"} del ritmo: {formatPercent(String(pace.share))} a {pace.elapsed} de {pace.total} días hábiles
            </p>
          )}
        </>
      )}
    </Tile>
  );
}

/** The month's sale against its budget, with the pace mark and the projected close. */
export function SalesAgainstBudget({ board }: { board: BudgetFigures }) {
  const { totals } = board;
  const pace = monthPace(board.period.period);
  const projection = pace ? projectedClose(toNumber(totals.current.net) ?? 0, pace) : null;
  const budget = toNumber(totals.budget_sales);
  const compliance = toNumber(totals.derived.compliance);
  const running = pace?.running ?? false;
  const expected = expectedShare(pace, board.period.is_finished);
  const gap = compliance !== null && expected !== null ? compliance - expected : null;
  const tone = paceTone(compliance, expected);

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
          <Bar compliance={compliance} tone={tone} pace={running && pace ? pace.share : null} className="mt-4 h-3" />

          <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <Compliance value={totals.derived.compliance} tone={tone} large />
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
