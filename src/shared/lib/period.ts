/** A whole year, or one month of it; a null year is every year (no period at all). */
export interface Period {
  year: number | null;
  /** 1 to 12; null is the whole year. */
  month: number | null;
}

/** The first year the views of «Ventas e inventarios» offer. */
export const FIRST_YEAR = 2025;

export const MONTH_NAMES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** «noviembre de 2026», «2026» or «todos los años», for the line that says what is shown. */
export function periodName(period: Period): string {
  if (period.year === null) return "todos los años";
  return period.month === null ? String(period.year) : `${MONTH_NAMES[period.month - 1].toLowerCase()} de ${period.year}`;
}

/** `year` and `month` for the API; every year sends neither. */
export function periodQuery(period: Period): { year: number | null; month: number | null } {
  return { year: period.year, month: period.year === null ? null : period.month };
}
