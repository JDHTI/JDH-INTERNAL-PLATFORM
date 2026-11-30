"use client";

import { useState } from "react";
import { CloudOff, FileDown, FileX2, Loader2, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";

import { formatDay } from "@/features/supports/lib/format";
import FilterPanel from "@/shared/components/filter-panel";
import OptionFilter from "@/shared/components/option-filter";
import Pager from "@/shared/components/pager";
import BasePicker, { SUPPLIER_PICKER, type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import StatePanel from "@/shared/components/state-panel";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker } from "@/shared/components/ui/date-range-picker";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useGenerateNoveltyNotice, useSupplierNovelties } from "../hooks/use-increase-requests";
import { today } from "../lib/format";
import { OBSERVATIONS, type SupplierNoveltyFilters, type SupplierNoveltyKind } from "../types/increase-requests.types";

const PAGE_SIZE = 50;
const numberFormat = new Intl.NumberFormat("es-CO");

const KINDS: Record<SupplierNoveltyKind, { label: string; help: string }> = {
  referencia_inactiva: { label: "Referencias inactivas", help: "Vinieron en la MAESTRA pero no son productos activos del proveedor." },
  novedad_proveedor: { label: "Novedades del proveedor", help: "Filas que el proveedor marcó, como DESCONTINUADO." },
};

const SUPPLIER_FILTER: BasePickerConfig = { ...SUPPLIER_PICKER, placeholder: "Proveedor: nombre o código" };
const OBSERVATION_OPTIONS = OBSERVATIONS.map((value) => ({ value, label: value.replaceAll("_", " ") }));

/**
 * What the MAESTRA said besides costs: references that are not active
 * products of the supplier and rows the supplier marked (DESCONTINUADO …),
 * one row per supplier and reference with how often it came back. Marked
 * novelties, or every one of the filters, go out in «Comunicado de novedades».
 */
export default function SupplierNoveltiesView() {
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const [kind, setKind] = useState<SupplierNoveltyKind | "">("");
  const [observation, setObservation] = useState("");
  const [text, setText] = useState("");
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(text.trim());
  const filters: SupplierNoveltyFilters = {
    supplier: supplier?.value ?? "",
    kind,
    observation,
    q,
    since: range?.from ?? "",
    until: range?.to ?? "",
  };
  const query = useSupplierNovelties({ ...filters, page, size: PAGE_SIZE });
  const notice = useGenerateNoveltyNotice();
  const result = query.data;
  const rows = result?.items ?? [];
  const filtered = supplier !== null || kind !== "" || observation !== "" || q !== "" || range !== null;

  // The selection belongs to the filter it was made under: another filter starts empty.
  const filterKey = JSON.stringify(filters);
  const [picked, setPicked] = useState<{ key: string; ids: Set<string> }>({ key: "", ids: new Set() });
  const selected = picked.key === filterKey ? picked.ids : new Set<string>();
  const pageIds = rows.map((row) => row.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someChecked = pageIds.some((id) => selected.has(id));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked({ key: filterKey, ids: next });
  };
  const togglePage = (on: boolean) => {
    const next = new Set(selected);
    for (const id of pageIds) {
      if (on) next.add(id);
      else next.delete(id);
    }
    setPicked({ key: filterKey, ids: next });
  };

  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const clear = () =>
    reset(() => {
      setSupplier(null);
      setKind("");
      setObservation("");
      setText("");
      setRange(null);
    });
  const generate = () =>
    notice.mutate(selected.size > 0 ? { ids: [...selected] } : filters, {
      onSuccess: () => toast.success("Comunicado de novedades descargado."),
      onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
    });

  return (
    <div className="space-y-3">
      <FilterPanel
        label="Filtros de las novedades de proveedor"
        columns="md:grid-cols-4"
        fields={
          <>
            <BasePicker
              config={SUPPLIER_FILTER}
              hideLabel
              selected={supplier}
              onSelect={(option) => reset(() => setSupplier(option))}
              onClear={() => reset(() => setSupplier(null))}
            />
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
              <Input
                type="search"
                value={text}
                onChange={(event) => reset(() => setText(event.target.value))}
                placeholder="Referencia o descripción"
                aria-label="Buscar por referencia o descripción"
                className="pl-9"
              />
            </div>
            <OptionFilter
              label="Observación"
              allLabel="Todas las observaciones"
              value={observation}
              options={OBSERVATION_OPTIONS}
              loading={false}
              onChange={(next) => reset(() => setObservation(next))}
            />
            <DateRangePicker
              value={range ?? {}}
              max={today()}
              label="Último reporte"
              placeholder="Último reporte: cualquier fecha"
              onChange={(next) => reset(() => setRange(next.from && next.to ? { from: next.from, to: next.to } : null))}
            />
          </>
        }
        chips={
          <div role="group" aria-label="Filtrar por tipo de novedad" className="flex flex-wrap gap-2">
            {(Object.keys(KINDS) as SupplierNoveltyKind[]).map((key) => (
              <ToggleChip
                key={key}
                active={kind === key}
                onClick={() => reset(() => setKind((current) => (current === key ? "" : key)))}
                count={result?.counts[key] ?? (result ? 0 : undefined)}
                title={KINDS[key].help}
              >
                {KINDS[key].label}
              </ToggleChip>
            ))}
          </div>
        }
        end={
          filtered && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Limpiar filtros
            </Button>
          )
        }
      />

      {result && result.total > 0 && (
        <div role="region" aria-label="Comunicado de novedades" className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
          <span className="text-sm tabular-nums" aria-live="polite">
            {selected.size > 0 ? (
              <span className="font-medium">
                {numberFormat.format(selected.size)} {selected.size === 1 ? "novedad seleccionada" : "novedades seleccionadas"}
              </span>
            ) : (
              <span className="text-text-secondary">
                Sin selección, el comunicado lleva las {numberFormat.format(result.total)} novedades {filtered ? "del filtro" : "registradas"}.
              </span>
            )}
          </span>
          {selected.size > 0 && (
            <Button variant="ghost" size="sm" className="max-md:h-11" onClick={() => setPicked({ key: filterKey, ids: new Set() })}>
              <X aria-hidden="true" /> Quitar selección
            </Button>
          )}
          <Button className="ml-auto max-md:h-11" onClick={generate} disabled={notice.isPending}>
            {notice.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />} Comunicado de novedades
          </Button>
        </div>
      )}

      {query.isPending ? (
        <div className="h-64 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las novedades" />
      ) : query.isError && !result ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron cargar las novedades"
          action={
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </StatePanel>
      ) : rows.length === 0 ? (
        <StatePanel
          icon={FileX2}
          title={filtered ? "Ninguna novedad coincide con los filtros" : "Aún no hay novedades de proveedor"}
          action={
            filtered ? (
              <Button variant="outline" onClick={clear}>
                Limpiar filtros
              </Button>
            ) : undefined
          }
        >
          Las novedades se guardan al cargar una MAESTRA que trae referencias inactivas o filas marcadas por el proveedor.
        </StatePanel>
      ) : (
        <div className={cn("space-y-3", query.isPlaceholderData && "opacity-60")}>
          <div className="relative overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-max text-left text-sm">
              <caption className="sr-only">Novedades de proveedor</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="w-10 py-2 pl-3 pr-0">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      ref={(element) => {
                        if (element) element.indeterminate = someChecked && !allChecked;
                      }}
                      onChange={(event) => togglePage(event.target.checked)}
                      aria-label="Seleccionar las novedades de esta página"
                      className="size-4 accent-[var(--primary)]"
                    />
                  </th>
                  <th scope="col" className="px-3 py-2">Proveedor</th>
                  <th scope="col" className="px-3 py-2">Referencia</th>
                  <th scope="col" className="px-3 py-2">Novedad</th>
                  <th scope="col" className="px-3 py-2">Estado del ítem</th>
                  <th scope="col" className="px-3 py-2 text-right">Reportada</th>
                  <th scope="col" className="px-3 py-2">Archivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const checked = selected.has(row.id);
                  return (
                    <tr key={row.id} className={cn("align-top hover:bg-primary-subtle", checked && "bg-primary-subtle")}>
                      <td className="py-2 pl-3 pr-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(row.id)}
                          aria-label={`Seleccionar la novedad de ${row.sku}, ${row.supplier_name ?? row.supplier_code}`}
                          className="size-4 accent-[var(--primary)]"
                        />
                      </td>
                      <td className="max-w-64 px-3 py-2">
                        <span className="block truncate" title={row.supplier_name ?? undefined}>
                          {row.supplier_code} - {row.supplier_name ?? "Sin nombre"}
                        </span>
                      </td>
                      <td className="max-w-80 px-3 py-2">
                        <span className="font-mono">{row.sku}</span>
                        {row.description && (
                          <span className="block truncate text-xs text-text-secondary" title={row.description}>
                            {row.description}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {row.kind_label}
                        {row.observation && <span className="block text-xs text-text-secondary">{row.observation}</span>}
                      </td>
                      <td className="px-3 py-2">{row.item_state ?? "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {formatDay(row.last_reported_on)}
                        <span className="block text-xs text-text-secondary">
                          {row.times_reported > 1
                            ? `${numberFormat.format(row.times_reported)} veces, desde ${formatDay(row.first_reported_on)}`
                            : "Primera vez"}
                        </span>
                      </td>
                      <td className="max-w-64 px-3 py-2">
                        <span className="block truncate" title={row.file_name ?? undefined}>
                          {row.file_name ?? "—"}
                          {row.row_number !== null && <span className="text-text-secondary"> · fila {row.row_number}</span>}
                        </span>
                        <span className="block text-xs text-text-secondary">{row.reported_by}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">
                {numberFormat.format(result.total)} {result.total === 1 ? "novedad" : "novedades"}
              </span>
              <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
