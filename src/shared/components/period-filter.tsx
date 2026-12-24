"use client";

import { Dropdown } from "@/shared/components/ui/dropdown";
import { FIRST_YEAR, MONTH_NAMES, type Period } from "@/shared/lib/period";

const ALL_YEARS = "todos";

/**
 * Two lists, Año and Mes, in place of a range of days. Only years from 2025 to
 * this one, and in this year only the months already started: the API refuses
 * a period that has not begun. With `allYears`, «Todos los años» drops the
 * period and turns the month off.
 */
export default function PeriodFilter({
  label,
  value,
  onChange,
  allYears = false,
  wholeYearLabel = "Todo el año",
}: {
  /** What the dates are, on top of the two lists: «Fecha de la orden». */
  label: string;
  value: Period;
  onChange: (next: Period) => void;
  allYears?: boolean;
  /** The month list's empty value. */
  wholeYearLabel?: string;
}) {
  const today = new Date();
  const current = today.getFullYear();
  const started = today.getMonth() + 1;
  const years = Array.from({ length: current - FIRST_YEAR + 1 }, (_, index) => current - index);
  const lastMonth = value.year === current ? started : 12;

  const pickYear = (raw: string) => {
    if (raw === ALL_YEARS) return onChange({ year: null, month: null });
    const year = Number(raw);
    // A month that has not started in the year picked goes back to the whole year.
    onChange({ year, month: year === current && value.month !== null && value.month > started ? null : value.month });
  };

  return (
    <div role="group" aria-label={label} className="w-full space-y-1 sm:w-80">
      <span className="block text-xs font-medium text-text-secondary" aria-hidden="true">
        {label}
      </span>
      {/* 44 px on a phone, like the C.O. list beside it. */}
      <div className="grid grid-cols-2 gap-2">
        <Dropdown
          triggerClassName="max-sm:h-11"
          aria-label={`${label}: año`}
          value={value.year === null ? ALL_YEARS : String(value.year)}
          options={[...(allYears ? [{ value: ALL_YEARS, label: "Todos los años" }] : []), ...years.map((year) => ({ value: String(year), label: String(year) }))]}
          onValueChange={pickYear}
        />
        <Dropdown
          triggerClassName="max-sm:h-11"
          aria-label={`${label}: mes`}
          value={value.month === null ? "" : String(value.month)}
          options={[{ value: "", label: wholeYearLabel },...MONTH_NAMES.slice(0, lastMonth).map((name, index) => ({ value: String(index + 1), label: name }))]}
          onValueChange={(raw) => onChange({ year: value.year, month: raw === "" ? null : Number(raw) })}
          disabled={value.year === null}
        />
      </div>
    </div>
  );
}
