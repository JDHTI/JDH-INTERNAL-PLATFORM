/*
 * Client-side copy of the API's business-day rule, used only to preview a
 * due date while a case is being written. The API recomputes and is the
 * authority: whatever it returns replaces this estimate.
 */

import { addDays, isHoliday, parseIsoDate, toIsoDate } from "@/shared/lib/colombian-holidays";

export { parseIsoDate, toIsoDate };

function isBusinessDay(date: Date): boolean {
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !isHoliday(date);
}

/**
 * First date whose inclusive business-day count reaches `days`, like the
 * spreadsheet's NETWORKDAYS: a reception on a business day is day one.
 */
export function addBusinessDays(start: string, days: number): string {
  let date = parseIsoDate(start);
  if (days <= 0) return start;
  let count = 0;
  for (;;) {
    if (isBusinessDay(date)) count += 1;
    if (count >= days) return toIsoDate(date);
    date = addDays(date, 1);
  }
}
