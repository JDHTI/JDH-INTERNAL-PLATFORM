"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ClipboardList, Paperclip, RotateCw, SearchX } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker } from "@/shared/components/ui/date-range-picker";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { SearchInput } from "@/shared/components/ui/search-input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { formatIso, toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useFormatSites, useInspections } from "../hooks/use-sig-formats";
import { formatScore, inspectionPath } from "../lib/format";
import type { InspectionFilters, InspectionSummary } from "../types/sig-formats.types";

const EMPTY_FILTERS: InspectionFilters = {
  site: "",
  q: "",
  source: "",
  include_void: false,
  only_with_findings: false,
  page: 1,
};

const SOURCE_OPTIONS = [
  { value: "app", label: "Registradas en la plataforma" },
  { value: "importacion", label: "Cargadas del histórico" },
];

/**
 * The inspections of a format, or of every format when `slug` is null: filters on top (dates,
 * sede, text, origin, findings, voided), then a table on the desktop and one card per inspection
 * on the phone, with what decides whether to open it: consecutive, subject, compliance, findings.
 */
export default function InspectionsList({
  area,
  slug,
  hasCompliance = true,
  emptyAction,
}: {
  area: string;
  slug: string | null;
  /** False for a weighing (P.34), which is not answered on a scale: no compliance, no findings. */
  hasCompliance?: boolean;
  /** What resolves an empty format (register the first one), when the person can. */
  emptyAction?: React.ReactNode;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState<InspectionFilters>(EMPTY_FILTERS);
  const q = useDebouncedValue(filters.q);
  const inspections = useInspections(area, slug, { ...filters, q });
  const sites = useFormatSites(true);
  const isFiltered =
    Boolean(filters.date_from || filters.date_to || filters.site || filters.q.trim() || filters.source) ||
    filters.include_void ||
    filters.only_with_findings;
  // Any filter goes back to the first page (DESIGN.md §7.3).
  const update = (patch: Partial<InspectionFilters>) => setFilters((current) => ({ ...current, ...patch, page: 1 }));
  const page = inspections.data;
  const items = page?.items ?? [];
  const showFormat = slug === null;
  // The subject is often the sede alone (F.01, F.07): then its column would repeat the next one.
  const showSubject = items.some((item) => item.subject && item.subject !== item.site);

  return (
    <div className="space-y-3">
      <FilterPanel
        label="Filtros de las inspecciones"
        columns="md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]"
        fields={
          <>
            <SearchInput
              aria-label="Buscar por consecutivo, sede, sujeto o quien inspeccionó"
              placeholder="Consecutivo, sede o quien inspeccionó"
              value={filters.q}
              onChange={(event) => update({ q: event.target.value })}
            />
            <DateRangePicker
              label="Fecha de la inspección"
              value={{ from: filters.date_from, to: filters.date_to }}
              onChange={(range) => update({ date_from: range.from, date_to: range.to })}
              max={toIso(new Date())}
              placeholder="Cualquier fecha"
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
            <Dropdown
              aria-label="Origen"
              options={SOURCE_OPTIONS}
              value={filters.source}
              onValueChange={(source) => update({ source: source as InspectionFilters["source"] })}
              placeholder="Todo origen"
              clearable
              clearLabel="Todo origen"
              className="max-md:h-11"
            />
          </>
        }
        chips={
          <>
            {hasCompliance && (
              <ToggleChip active={filters.only_with_findings} onClick={() => update({ only_with_findings: !filters.only_with_findings })}>
                Solo con hallazgos
              </ToggleChip>
            )}
            <ToggleChip active={filters.include_void} onClick={() => update({ include_void: !filters.include_void })}>
              Incluir anuladas
            </ToggleChip>
          </>
        }
        end={
          isFiltered && (
            <Button variant="ghost" className="max-md:h-11" onClick={() => setFilters(EMPTY_FILTERS)}>
              Limpiar filtros
            </Button>
          )
        }
      />

      {inspections.isPending ? (
        <TableSkeleton rows={6} label="Cargando las inspecciones" />
      ) : inspections.isError ? (
        <StatePanel
          icon={AlertCircle}
          tone="danger"
          title="No se pudieron cargar las inspecciones"
          action={
            <Button variant="outline" onClick={() => inspections.refetch()}>
              <RotateCw aria-hidden="true" />
              Reintentar
            </Button>
          }
        >
          {errorMessage(inspections.error)}
        </StatePanel>
      ) : items.length === 0 ? (
        isFiltered ? (
          <StatePanel
            icon={SearchX}
            title="Ninguna inspección coincide con los filtros"
            action={
              <Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>
                Limpiar filtros
              </Button>
            }
          >
            Prueba con otras fechas u otra sede, o incluye las anuladas.
          </StatePanel>
        ) : (
          <StatePanel icon={ClipboardList} title="Aún no hay inspecciones registradas" action={emptyAction}>
            {slug === null
              ? "Las inspecciones de todos los formatos aparecen aquí en cuanto se registran o se cargan del histórico."
              : "Cada inspección que se registre o se cargue del histórico aparece aquí, con su consecutivo."}
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3 transition-opacity", inspections.isPlaceholderData && "opacity-60")} aria-busy={inspections.isPlaceholderData}>
          <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
            <table className="w-full text-sm">
              <thead className="bg-canvas-subtle text-left text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2">Consecutivo</th>
                  <th scope="col" className="px-3 py-2 text-right">Fecha</th>
                  {showFormat && <th scope="col" className="px-3 py-2">Formato</th>}
                  {showSubject && <th scope="col" className="px-3 py-2">Inspección</th>}
                  <th scope="col" className="px-3 py-2">Sede</th>
                  <th scope="col" className="px-3 py-2">Inspeccionó</th>
                  {hasCompliance && <th scope="col" className="px-3 py-2 text-right">Cumplimiento</th>}
                  {hasCompliance && <th scope="col" className="px-3 py-2 text-right">Hallazgos</th>}
                  <th scope="col" className="px-3 py-2">
                    <span className="sr-only">Estado</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    // The consecutive holds the real link; the row click is a mouse shortcut.
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest("a, button")) return;
                      if (window.getSelection()?.toString()) return;
                      router.push(inspectionPath(area, item.id));
                    }}
                    className={cn("h-10 cursor-pointer hover:bg-primary-subtle", item.voided_at && "text-text-secondary")}
                  >
                    <td className="px-3 py-1 whitespace-nowrap">
                      <Link
                        href={inspectionPath(area, item.id)}
                        className={cn(
                          "rounded-sm font-mono text-[13px] font-medium underline-offset-2 hover:underline",
                          item.voided_at && "line-through"
                        )}
                      >
                        {item.consecutive}
                      </Link>
                    </td>
                    <td className="tabular px-3 py-1 text-right whitespace-nowrap">{formatIso(item.inspected_on)}</td>
                    {showFormat && <td className="px-3 py-1 font-mono text-[13px] whitespace-nowrap">{item.format_code}</td>}
                    {showSubject && (
                      <td className="max-w-64 px-3 py-1">
                        <span className="block truncate" title={item.subject ?? undefined}>
                          {item.subject ?? <span className="text-text-secondary">Sin dato</span>}
                        </span>
                      </td>
                    )}
                    <td className="max-w-48 px-3 py-1">
                      <span className="block truncate">{item.site ?? <span className="text-text-secondary">Sin dato</span>}</span>
                    </td>
                    <td className="max-w-48 px-3 py-1">
                      <span className="block truncate" title={item.inspector_name}>
                        {item.inspector_name}
                      </span>
                    </td>
                    {hasCompliance && (
                      <td className="tabular px-3 py-1 text-right whitespace-nowrap">
                        {formatScore(item.score) ?? <span className="text-text-secondary">No aplica</span>}
                      </td>
                    )}
                    {hasCompliance && <td className="tabular px-3 py-1 text-right">{item.bad_count}</td>}
                    <td className="px-3 py-1">
                      <InspectionBadges item={item} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border md:hidden">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={inspectionPath(area, item.id)}
                  className="block space-y-1.5 p-3 hover:bg-primary-subtle focus-visible:outline-offset-[-2px]"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className={cn("font-mono text-[13px] font-medium", item.voided_at && "line-through")}>
                      {item.consecutive}
                    </span>
                    <span className="tabular text-[13px] text-text-secondary">{formatIso(item.inspected_on)}</span>
                  </span>
                  <span className="block truncate font-medium">
                    {item.subject ?? item.site ?? "Sin sede"}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
                    {hasCompliance && (
                      <>
                        <span className="tabular">
                          <span className="text-text-secondary">Cumplimiento </span>
                          {formatScore(item.score) ?? "no aplica"}
                        </span>
                        <span className="tabular">
                          <span className="text-text-secondary">Hallazgos </span>
                          {item.bad_count}
                        </span>
                      </>
                    )}
                    <InspectionBadges item={item} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {page && <Pager page={page.page} size={page.size} total={page.total} count={items.length} onPageChange={(next) => setFilters((current) => ({ ...current, page: next }))} />}
        </div>
      )}
    </div>
  );
}

/** «Anulada» and «Histórico» say it in words; a clip says it carries attachments. */
export function InspectionBadges({ item }: { item: InspectionSummary }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {item.voided_at && <Badge tone="danger">Anulada</Badge>}
      {item.source === "importacion" && <Badge tone="neutral">Histórico</Badge>}
      {item.files > 0 && (
        <span className="inline-flex items-center gap-0.5 text-[13px] text-text-secondary" title={`${item.files} adjuntos`}>
          <Paperclip className="size-3.5" aria-hidden="true" />
          <span className="tabular">{item.files}</span>
          <span className="sr-only"> adjuntos</span>
        </span>
      )}
    </span>
  );
}
