import { toNumber, type Decimal } from "@/shared/lib/format";

export { formatDay, formatMillions } from "@/features/inventory/lib/format";
export { formatMonth, formatWhen } from "@/features/purchases/lib/format";
export { formatShare } from "@/features/sales/lib/format";

const oneDecimal = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** «42,3»; a dash without a figure. */
export function formatOneDecimal(value: Decimal | null | undefined): string {
  const parsed = toNumber(value);
  return parsed === null ? "—" : oneDecimal.format(parsed);
}

/** A part of the sale, 0 to 1; null without sale or without the part. */
export function shareOf(part: Decimal | null, sales: Decimal): number | null {
  const value = toNumber(part);
  const total = toNumber(sales);
  return value === null || !total ? null : value / total;
}
