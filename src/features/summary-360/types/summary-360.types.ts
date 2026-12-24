import type { Decimal } from "@/shared/lib/format";

/** Empty strings are «every value»; an empty C.O. is the national total. */
export interface Summary360Filters {
  /** A whole year, or one month of it (the current one ends today). */
  year: number;
  month: number | null;
  co: string;
  category: string;
  subcategory: string;
  line: string;
  manufacturer: string;
  /** The commercial supplier's code. */
  supplier: string;
  /** The customer's channel: it narrows the sales only. */
  channel: string;
}

export interface Summary360Stock {
  total: Decimal;
  /** Without the promotional and damaged-goods warehouses. */
  sellable: Decimal;
  not_sellable: Decimal;
  cutoff_date: string;
  /** hoy: the open month's cut; cierre: a closed month's. */
  as_of: "hoy" | "cierre";
}

/** A column of the margins table. The five fields after the gross margin are null until their rule is defined. */
export interface MarginColumn {
  /** «Dic 26», or «01/01/2026 a 24/12/2026». */
  label: string;
  since: string;
  until: string;
  sales: Decimal;
  cost: Decimal;
  gross_margin: Decimal;
  /** 0 to 1; null without sales. */
  gross_margin_pct: Decimal | null;
  tactical_supports: Decimal | null;
  supplier_notes: Decimal | null;
  recomposed_margin: Decimal | null;
  logistics_expense: Decimal | null;
  margin_after_logistics: Decimal | null;
}

export interface Summary360 {
  period: { since: string; until: string; days: number; year: number; month: number | null };
  filters: {
    co: string | null;
    category: string | null;
    subcategory: string | null;
    line: string | null;
    manufacturer: string | null;
    supplier: string | null;
    channel: string | null;
    /** No C.O., product or channel filter. */
    national: boolean;
  };
  stock: Summary360Stock | null;
  /** Sellable stock ÷ the period's daily cost of sales. */
  inventory_days: Decimal | null;
  committed_capital: { total: Decimal; stock: Decimal; pending_orders: Decimal };
  /** Null while the DWH computes them; always national. */
  payables: { value: Decimal; cutoff: string; payment_days: Decimal | null; scope: "nacional" } | null;
  /** National and without filters only. */
  net_capital: { value: Decimal; sellable: Decimal; payables: Decimal; payables_cutoff: string; note: string } | null;
  sales: { sales: Decimal; cost: Decimal; gross_margin: Decimal; gross_margin_pct: Decimal | null };
  /** Before VAT, today. */
  pending_orders: { value: Decimal; lines: number; older_than_30_value: Decimal; read_at: string };
  /** National plus imported goods, net of returns, before VAT. */
  purchases: { net: Decimal; imports: Decimal };
  margins: { month: MarginColumn; period: MarginColumn };
  monthly: { month: string; closing_stock: Decimal | null; cost_of_sales: Decimal }[];
  to_define: { key: string; label: string; reason: string }[];
  warnings: string[];
}
