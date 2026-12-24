"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Loader2, Plus, Scale } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import { Alert } from "@/shared/components/ui/alert";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { DateRangePicker } from "@/shared/components/ui/date-range-picker";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { formatIso, toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useFormat, useFormatSites, useIndicator } from "../hooks/use-sig-formats";
import { formatKg, formatMonth, formatPath, formatScore } from "../lib/format";
import { downloadIndicatorWorkbook } from "../services/sig-formats.service";
import type { Format, Indicator, IndicatorFigures, IndicatorFilters, IndicatorRow, IndicatorSource } from "../types/sig-formats.types";
import FormatHeader from "./format-header";
import { FormatHelp } from "./format-help";
import { FormatError, FormatSkeleton } from "./format-states";
import { DESTINATIONS, DestinationBars, MonthlyBars } from "./indicator-charts";

const EMPTY: IndicatorFilters = { site: "" };
const ROWS_PER_PAGE = 20;
const count = new Intl.NumberFormat("es-CO");

/**
 * An indicator nobody fills (P.34.F.03): where the waste weighed in the period ended up, month by
 * month, by sede and day by day, computed by the API out of the weighings. So it has no new
 * inspection of its own: it points at the formats it comes from.
 */
export default function IndicatorScreen({ area, format }: { area: string; format: Format }) {
  const [filters, setFilters] = useState<IndicatorFilters>(EMPTY);
  const [download, setDownload] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const indicator = useIndicator(format.slug, filters);
  const sites = useFormatSites(true);
  const isFiltered = Boolean(filters.date_from || filters.date_to || filters.site);
  const data = indicator.data;

  const update = (patch: Partial<IndicatorFilters>) => {
    setDownload({ busy: false, error: null });
    setFilters((current) => ({ ...current, ...patch }));
  };

  const downloadWorkbook = async () => {
    setDownload({ busy: true, error: null });
    try {
      await downloadIndicatorWorkbook(format.slug, format.code, filters);
      setDownload({ busy: false, error: null });
    } catch (error) {
      setDownload({ busy: false, error: errorMessage(error) });
    }
  };

  return (
    <div className="space-y-6">
      <FormatHeader
        area={area}
        format={format}
        actions={
          <Button size="lg" className="max-md:h-11" onClick={downloadWorkbook} disabled={download.busy}>
            {download.busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            Descargar Excel
          </Button>
        }
      />
      {/* Beside the filters it asks to narrow: the sheet has 366 rows. */}
      {download.error && <Alert severity="danger">{download.error}</Alert>}

      <FormatHelp definition={format.definition} />

      <FilterPanel
        label="Filtros del indicador"
        columns="md:grid-cols-[minmax(0,18rem)_minmax(0,18rem)_auto] md:justify-start"
        fields={
          <>
            <DateRangePicker
              label="Periodo"
              value={{ from: filters.date_from, to: filters.date_to }}
              onChange={(range) => update({ date_from: range.from, date_to: range.to })}
              max={toIso(new Date())}
              placeholder="Año en curso"
            />
            <Dropdown
              aria-label="Sede"
              options={(sites.data ?? []).map((site) => ({ value: site, label: site }))}
              value={filters.site}
              onValueChange={(site) => update({ site })}
              placeholder="Todas las sedes"
              clearable
              clearLabel="Todas las sedes"
              searchable
              searchPlaceholder="Buscar sede"
              className="max-md:h-11"
            />
            {isFiltered && (
              <Button variant="ghost" className="max-md:h-11" onClick={() => update({ date_from: undefined, date_to: undefined, site: "" })}>
                Limpiar filtros
              </Button>
            )}
          </>
        }
      />

      {indicator.isPending ? (
        <FormatSkeleton />
      ) : indicator.isError ? (
        <FormatError error={indicator.error} onRetry={() => indicator.refetch()} area={area} />
      ) : (
        data && (
          <div className={cn("space-y-6 transition-opacity", indicator.isPlaceholderData && "opacity-60")} aria-busy={indicator.isPlaceholderData}>
            <Report area={area} data={data} />
          </div>
        )
      )}
    </div>
  );
}

function Report({ area, data }: { area: string; data: Indicator }) {
  const period = `Del ${formatIso(data.date_from)} al ${formatIso(data.date_to)}${data.site ? `, ${data.site}` : ", todas las sedes"}`;
  const isEmpty = (toNumber(data.totals.total_kg) ?? 0) === 0;
  const unclassified = toNumber(data.unclassified_kg) ?? 0;

  return (
    <>
      {unclassified > 0 && (
        <Alert severity="warning">
          Hay {formatKg(unclassified)} de históricos cuyo residuo no se pudo leer en el Excel. No suman en ninguna cifra: para contarlos,
          anula ese aforo y regístralo de nuevo.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {isEmpty ? (
          <StatePanel icon={Scale} title="No hay residuos pesados en el periodo">
            {period}. Registra un aforo, o elige otras fechas u otra sede.
          </StatePanel>
        ) : (
          <section aria-labelledby="indicador-destino" className="space-y-5 rounded-lg border border-border bg-surface p-4">
            <div>
              <h2 id="indicador-destino" className="text-base font-semibold">
                En qué terminan los residuos
              </h2>
              <p className="tabular text-[13px] text-text-secondary">{period}</p>
            </div>
            <p>
              <span className="tabular block text-3xl font-semibold tracking-tight">{formatKg(data.totals.total_kg)}</span>
              <span className="text-[13px] text-text-secondary">Total generado</span>
            </p>
            <DestinationBars totals={data.totals} />
          </section>
        )}
        <Sources area={area} sources={data.sources} />
      </div>

      {!isEmpty && (
        <>
          <section aria-labelledby="indicador-meses" className="space-y-4">
            <h2 id="indicador-meses" className="text-xl font-semibold tracking-tight">
              Mes a mes
            </h2>
            {data.months.length > 1 && (
              <div className="rounded-lg border border-border bg-surface p-4">
                <MonthlyBars months={data.months} />
              </div>
            )}
            <Breakdown heading="Mes" rows={data.months.map((item) => ({ key: item.month, name: formatMonth(item.month), figures: item }))} />
          </section>

          {data.site === null && (
            <section aria-labelledby="indicador-sedes" className="space-y-4">
              <h2 id="indicador-sedes" className="text-xl font-semibold tracking-tight">
                Por sede
              </h2>
              <Breakdown
                heading="Sede"
                withShare
                rows={[...data.sites]
                  .sort((a, b) => (toNumber(b.total_kg) ?? 0) - (toNumber(a.total_kg) ?? 0))
                  .map((item) => ({ key: item.site ?? "sin-sede", name: item.site ?? "Sin sede", figures: item }))}
              />
            </section>
          )}

          {/* A new period or sede starts at its first page. */}
          <DailyTable key={`${data.date_from}-${data.date_to}-${data.site ?? ""}`} rows={data.rows} />
        </>
      )}
    </>
  );
}

/** The formats the figures come from, each with its weighings of the period and its way in. */
function Sources({ area, sources }: { area: string; sources: IndicatorSource[] }) {
  return (
    <section aria-labelledby="indicador-origen" className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <div>
        <h2 id="indicador-origen" className="text-base font-semibold">
          De dónde sale
        </h2>
        <p className="text-[13px] text-text-secondary">Un aforo nuevo o anulado cambia el indicador de inmediato.</p>
      </div>
      <ul className="divide-y divide-border">
        {sources.map((source) => (
          <SourceItem key={source.slug} area={area} source={source} />
        ))}
      </ul>
    </section>
  );
}

function SourceItem({ area, source }: { area: string; source: IndicatorSource }) {
  const format = useFormat(source.slug);
  const path = formatPath(area, source.slug);
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="text-sm">
        <Link href={path} className="rounded-sm font-medium underline underline-offset-2">
          {source.short_name}
        </Link>
        <p className="tabular text-[13px] text-text-secondary">
          {source.code} · {count.format(source.inspections)} {source.inspections === 1 ? "aforo" : "aforos"}
        </p>
      </div>
      {format.data?.can_register && (
        <Link href={`${path}/nueva`} className={cn(buttonVariants({ variant: "outline" }), "max-md:h-11 max-md:w-full")}>
          <Plus aria-hidden="true" />
          Registrar aforo
        </Link>
      )}
    </li>
  );
}

const SHARES = [...DESTINATIONS.map(({ pct, short }) => ({ pct, short })), { pct: "sin_indicador_pct" as const, short: "Sin indicador" }];

/** The total and every share, by month or by sede; `withShare` draws each total against the largest. */
function Breakdown({
  heading,
  rows,
  withShare = false,
}: {
  heading: string;
  rows: { key: string; name: string; figures: IndicatorFigures }[];
  withShare?: boolean;
}) {
  const max = Math.max(1, ...rows.map((row) => toNumber(row.figures.total_kg) ?? 0));
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full text-sm">
          <thead className="bg-canvas-subtle text-left text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">
            <tr>
              <th scope="col" className="px-3 py-2">{heading}</th>
              {withShare && <th scope="col" className="w-1/4 px-3 py-2"><span className="sr-only">Comparación</span></th>}
              <th scope="col" className="px-3 py-2 text-right">Total</th>
              {SHARES.map((share) => (
                <th key={share.pct} scope="col" className="px-3 py-2 text-right">{share.short}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.key} className="h-10">
                <th scope="row" className="px-3 py-1 text-left font-medium">{row.name}</th>
                {withShare && (
                  <td className="px-3 py-1" aria-hidden="true">
                    <span className="block h-2 rounded-r-sm bg-text-primary" style={{ width: `${((toNumber(row.figures.total_kg) ?? 0) / max) * 100}%` }} />
                  </td>
                )}
                <td className="tabular px-3 py-1 text-right font-medium whitespace-nowrap">{formatKg(row.figures.total_kg)}</td>
                {SHARES.map((share) => (
                  <td key={share.pct} className="tabular px-3 py-1 text-right whitespace-nowrap">
                    {formatScore(row.figures[share.pct]) ?? <span className="text-text-secondary">Sin dato</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border md:hidden">
        {rows.map((row) => (
          <li key={row.key} className="space-y-1.5 bg-surface p-3">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 font-medium">{row.name}</span>
              <span className="tabular shrink-0 font-medium">{formatKg(row.figures.total_kg)}</span>
            </span>
            <span className="tabular flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
              {SHARES.filter((share) => (toNumber(row.figures[share.pct]) ?? 0) > 0).map((share) => (
                <span key={share.pct}>
                  <span className="text-text-secondary">{share.short} </span>
                  {formatScore(row.figures[share.pct])}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

const DAILY: { key: Extract<keyof IndicatorFigures, `${string}_kg`>; label: string }[] = [
  { key: "aprovechable_kg", label: "Aprovechable" },
  { key: "total_no_aprovechable_kg", label: "No aprovechable" },
  { key: "biosanitario_kg", label: "Biosanitario" },
  { key: "total_especiales_quimicos_kg", label: "Especial y químico" },
  { key: "raee_kg", label: "RAEE" },
];

const residuesOf = (row: IndicatorRow) => [...new Set(Object.values(row.residues).flat())].join(", ");

/** One line per day, sede and area of origin, the latest first, as the sheet has them. */
function DailyTable({ rows }: { rows: IndicatorRow[] }) {
  const [page, setPage] = useState(1);
  const sorted = [...rows].sort((a, b) => b.day.localeCompare(a.day));
  const shown = sorted.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

  return (
    <section aria-labelledby="indicador-dias" className="space-y-4">
      <h2 id="indicador-dias" className="text-xl font-semibold tracking-tight">
        Día a día
      </h2>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full text-sm">
          <thead className="bg-canvas-subtle text-left text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">
            <tr>
              <th scope="col" className="px-3 py-2 text-right">Fecha</th>
              <th scope="col" className="px-3 py-2">Sede</th>
              <th scope="col" className="px-3 py-2">Área</th>
              <th scope="col" className="px-3 py-2">Residuos</th>
              {DAILY.map((column) => (
                <th key={column.key} scope="col" className="px-3 py-2 text-right">{column.label}</th>
              ))}
              <th scope="col" className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((row, index) => (
              <tr key={`${row.day}-${row.site}-${row.area}-${index}`} className="h-10">
                <td className="tabular px-3 py-1.5 text-right whitespace-nowrap">{formatIso(row.day)}</td>
                <td className="px-3 py-1.5">{row.site ?? <span className="text-text-secondary">Sin dato</span>}</td>
                <td className="px-3 py-1.5">{row.area ?? <span className="text-text-secondary">Sin dato</span>}</td>
                <td className="min-w-48 px-3 py-1.5 text-[13px] text-text-secondary">{residuesOf(row)}</td>
                {DAILY.map((column) => {
                  const value = toNumber(row[column.key]) ?? 0;
                  return (
                    <td key={column.key} className={cn("tabular px-3 py-1.5 text-right whitespace-nowrap", value === 0 && "text-text-secondary")}>
                      {formatKg(value)}
                    </td>
                  );
                })}
                <td className="tabular px-3 py-1.5 text-right font-medium whitespace-nowrap">{formatKg(row.total_kg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border md:hidden">
        {shown.map((row, index) => (
          <li key={`${row.day}-${row.site}-${row.area}-${index}`} className="space-y-1 bg-surface p-3 text-sm">
            <span className="flex items-baseline justify-between gap-3">
              <span className="tabular font-medium">{formatIso(row.day)}</span>
              <span className="tabular font-medium">{formatKg(row.total_kg)}</span>
            </span>
            <span className="block">{[row.site, row.area].filter(Boolean).join(" · ") || "Sin sede"}</span>
            <span className="block text-[13px] text-text-secondary">{residuesOf(row)}</span>
          </li>
        ))}
      </ul>
      {rows.length > ROWS_PER_PAGE && (
        <Pager page={page} size={ROWS_PER_PAGE} total={rows.length} count={shown.length} onPageChange={setPage} />
      )}
    </section>
  );
}
