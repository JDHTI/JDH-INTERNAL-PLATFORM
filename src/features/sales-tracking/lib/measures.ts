import { formatChange, formatCount, formatPercent, formatPesos } from "@/features/commercial-budget/lib/format";
import type { Period } from "@/features/commercial-budget/types/commercial-budget.types";
import { toNumber } from "@/shared/lib/format";

import type { ApiSort, Measures } from "../types/sales-tracking.types";

export type MeasureKey =
  | "net"
  | "last_year_net"
  | "variation"
  | "margin"
  | "last_year_margin"
  | "average_net"
  | "average_day"
  | "references"
  | "quantity"
  | "customers"
  | "suppliers";

/** What the table sorts by: a column or the row's name. */
export type TrackingSort = MeasureKey | "label";

/** The average of a day is the sale over the same days for every row, so it sorts as the sale. */
export const apiSort = (sort: TrackingSort): ApiSort => (sort === "average_day" ? "net" : sort);

/** The cuts whose months are not copied: a dash, because the API's zero there means «missing». */
export interface Gaps {
  current: boolean;
  lastYear: boolean;
  average: boolean;
}

/** «2026-12» and −1 is «2026-11». */
function monthsAway(period: Period, months: number): Period {
  const [year, month] = period.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 7);
}

/** The budget's cuts: the month, the three before it and the same one last year. */
export function findGaps(period: Period, missing: Period[]): Gaps {
  return {
    current: missing.includes(period),
    lastYear: missing.includes(monthsAway(period, -12)),
    average: [-1, -2, -3].some((months) => missing.includes(monthsAway(period, months))),
  };
}

export interface MeasureContext {
  /** Business days gone in the month (all of them once it is over). */
  days: number;
  gaps: Gaps;
}

export interface MeasureColumn {
  key: MeasureKey;
  /** In the header: short, up to two lines. */
  header: string;
  /** In the columns menu and the phone's order list. */
  name: string;
  help: string;
  byDefault: boolean;
  /** The cut the figure needs: without it there is nothing to show. */
  needs: (keyof Gaps)[];
  render: (row: Measures, context: MeasureContext) => string;
  /** A tooltip on the figure, when there is something more to say. */
  detail?: (row: Measures, context: MeasureContext) => string | undefined;
}

const lastYearCount = (value: number, context: MeasureContext) => (context.gaps.lastYear ? undefined : `${formatCount(value)} el año anterior`);

export const MEASURES: MeasureColumn[] = [
  {
    key: "net",
    header: "Venta",
    name: "Venta",
    help: "Venta neta del mes, antes de IVA y con devoluciones",
    byDefault: true,
    needs: ["current"],
    render: (row) => formatPesos(row.net),
  },
  {
    key: "last_year_net",
    header: "Venta año ant.",
    name: "Venta año anterior",
    help: "Venta neta del mismo mes del año anterior",
    byDefault: true,
    needs: ["lastYear"],
    render: (row) => formatPesos(row.last_year_net),
  },
  {
    key: "variation",
    header: "Variación",
    name: "Variación",
    help: "Venta del mes contra la del mismo mes del año anterior",
    byDefault: true,
    needs: ["current", "lastYear"],
    render: (row) => formatChange(row.variation),
  },
  {
    key: "margin",
    header: "Margen",
    name: "Margen",
    help: "Margen del mes, sin recomponer con apoyos",
    byDefault: true,
    needs: ["current"],
    render: (row) => formatPercent(row.margin),
  },
  {
    key: "last_year_margin",
    header: "Margen año ant.",
    name: "Margen año anterior",
    help: "Margen del mismo mes del año anterior, sin recomponer con apoyos",
    byDefault: true,
    needs: ["lastYear"],
    render: (row) => formatPercent(row.last_year_margin),
  },
  {
    key: "average_net",
    header: "Promedio mes",
    name: "Promedio mes",
    help: "Venta de los tres meses anteriores entre los meses en que la fila vendió",
    byDefault: true,
    needs: ["average"],
    render: (row) => (row.average_months === 0 ? "—" : formatPesos(row.average_net)),
    detail: (row, context) =>
      context.gaps.average || row.average_months === 0
        ? undefined
        : `Promedio de ${row.average_months} ${row.average_months === 1 ? "mes" : "meses"} con venta`,
  },
  {
    key: "average_day",
    header: "Promedio día",
    name: "Promedio día",
    help: "Venta del mes entre los días hábiles transcurridos",
    byDefault: true,
    needs: ["current"],
    render: (row, { days }) => {
      const net = toNumber(row.net);
      return net === null || days === 0 ? "—" : formatPesos(net / days);
    },
    detail: (_, { days }) => (days === 0 ? "El mes no tiene días hábiles transcurridos" : `Entre ${days} ${days === 1 ? "día hábil" : "días hábiles"}`),
  },
  {
    key: "references",
    header: "# refs.",
    name: "# referencias",
    help: "Referencias distintas con venta en el mes",
    byDefault: true,
    needs: ["current"],
    render: (row) => formatCount(row.references),
    detail: (row, context) => lastYearCount(row.last_year_references, context),
  },
  {
    key: "quantity",
    header: "Cantidad",
    name: "Cantidad",
    help: "Unidades vendidas en el mes",
    byDefault: false,
    needs: ["current"],
    render: (row) => formatCount(row.quantity),
    detail: (row, context) => (context.gaps.lastYear ? undefined : `${formatCount(row.last_year_quantity)} el año anterior`),
  },
  {
    key: "customers",
    header: "# clientes",
    name: "# clientes",
    help: "Sucursales de cliente con venta en el mes, como las cuenta el presupuesto",
    byDefault: false,
    needs: ["current"],
    render: (row) => formatCount(row.customers),
    detail: (row, context) => lastYearCount(row.last_year_customers, context),
  },
  {
    key: "suppliers",
    header: "# prov.",
    name: "# proveedores",
    help: "Proveedores comerciales distintos con venta en el mes",
    byDefault: false,
    needs: ["current"],
    render: (row) => formatCount(row.suppliers),
    detail: (row, context) => lastYearCount(row.last_year_suppliers, context),
  },
];

export const DEFAULT_COLUMNS: MeasureKey[] = MEASURES.filter((item) => item.byDefault).map((item) => item.key);

/** On a phone every card shows these three; the rest waits for a wider screen. */
export const PHONE_COLUMNS: MeasureKey[] = ["net", "variation", "margin"];

const MISSING_HELP = "Faltan ventas por copiar de los meses de esta cifra";

/** The text of a figure, or a dash with its reason when its months are not copied. */
export function measureCell(column: MeasureColumn, row: Measures, context: MeasureContext): { text: string; title?: string } {
  if (column.needs.some((cut) => context.gaps[cut])) return { text: "—", title: MISSING_HELP };
  return { text: column.render(row, context), title: column.detail?.(row, context) };
}
