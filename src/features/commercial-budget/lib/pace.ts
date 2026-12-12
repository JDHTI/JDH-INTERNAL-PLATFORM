import { addDays, isHoliday, toIsoDate } from "@/shared/lib/colombian-holidays";

import type { Period } from "../types/commercial-budget.types";

/**
 * JDH's business day for pace and projection: Monday to Saturday without Colombian holidays,
 * and the last day of the month always counts. October 2026 has 26, November 2026 has 23, the
 * same as the sales board.
 */
function isBusinessDay(date: Date, lastDay: string): boolean {
  if (toIsoDate(date) === lastDay) return true;
  return date.getUTCDay() !== 0 && !isHoliday(date);
}

const bogotaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" });

export interface MonthPace {
  /** Business days of the month. */
  total: number;
  /** Business days already over: up to yesterday in the current month, all in a past one. */
  elapsed: number;
  /** elapsed / total, from 0 to 1. */
  share: number;
  /** The month is under way: there is a pace to keep and a close to project. */
  running: boolean;
}

export function monthPace(period: Period, now: Date = new Date()): MonthPace | null {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return null;
  const first = new Date(Date.UTC(year, month - 1, 1));
  const last = new Date(Date.UTC(year, month, 0));
  const lastDay = toIsoDate(last);
  // Yesterday is the last day whose sales the daily copy brings.
  const today = bogotaDay.format(now);

  let total = 0;
  let elapsed = 0;
  for (let day = first; day <= last; day = addDays(day, 1)) {
    if (!isBusinessDay(day, lastDay)) continue;
    total += 1;
    if (toIsoDate(day) < today) elapsed += 1;
  }
  if (total === 0) return null;
  const running = today >= toIsoDate(first) && today <= lastDay;
  return { total, elapsed, share: elapsed / total, running };
}

/** The month's close at the pace so far: sale ÷ business days elapsed × business days. */
export function projectedClose(net: number, pace: MonthPace): number | null {
  if (!pace.running || pace.elapsed === 0) return null;
  return (net / pace.elapsed) * pace.total;
}
