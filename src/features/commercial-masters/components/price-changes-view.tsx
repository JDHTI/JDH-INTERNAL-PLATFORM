"use client";

import { useId, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CloudOff, FileX2, Lock, RefreshCw, Search } from "lucide-react";

import FilterPanel from "@/shared/components/filter-panel";
import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { ColorDot, colorStyle, colorTint, type PaletteKey } from "@/shared/components/ui/palette-color";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import {
  WAREHOUSE_CLASS_ORDER,
  WarehouseScopeSelect,
  scopeGroupKey,
  type WarehouseClass,
  type WarehouseScope,
} from "@/shared/components/warehouse-scope-select";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { toNumber, type Decimal } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { formatCop } from "@/features/supports/lib/format";

import { FILTER_TEXTS, FILTER_UNAVAILABLE, SEARCH_TEXTS, monthOptionLabel } from "../config/filter-texts";
import { usePriceChangeOptions, usePriceChangeSites, usePriceChanges } from "../hooks/use-price-changes";
import type { OptimalPrices, PriceChange, PriceChangeSite } from "../types/price-changes.types";
import type { IncreaseStatus } from "../types/price-increases.types";
import { INCREASE_STATUS, formatChange, formatIncreaseDay, formatMonth } from "./increase-format";
import IncreaseSupplierFilter from "./increase-supplier-filter";

const PAGE_SIZE = 50;
const numberFormat = new Intl.NumberFormat("es-CO");

/**
 * The three margin lists, each with its palette color (DESIGN.md §7.7: dot, low tint, text in
 * --text-primary), the same in the header and in every price chip.
 */
const LISTS: { key: keyof OptimalPrices; label: string; color: PaletteKey }[] = [
  { key: "food_service", label: "Food Service", color: "blue" },
  { key: "mayoristas", label: "Mayoristas", color: "purple" },
  { key: "masivo_food", label: "Masivo Food", color: "orange" },
];

const PRICES_HELP =
  "Precio óptimo de lista con el costo nuevo, para el margen óptimo de cada lista. Por unidad de inventario, sin IVA y sin apoyos.";

const EMPTY_SCOPE: WarehouseScope = { centers: [], groups: [] };
const CLASSES = new Set<string>(WAREHOUSE_CLASS_ORDER);

/** `co` and `grupo` as the URL has them; a group whose C.O. is not there is dropped. */
function readScope(searchParams: URLSearchParams): WarehouseScope {
  const centers = searchParams.getAll("co");
  const groups = searchParams.getAll("grupo").flatMap((value) => {
    const [center, classification] = value.split(":");
    return center && CLASSES.has(classification) && centers.includes(center)
      ? [{ center_code: center, classification: classification as WarehouseClass }]
      : [];
  });
  return { centers, groups };
}

/**
 * The C.O. and warehouse groups, kept in the URL (`co` and `grupo`, both repeated: `grupo=001:BP`)
 * so a shared link reads the same scope. The URL is read once; after that the panel's state
 * leads, because the URL catches up a moment later and a quick second tick would read the old one.
 */
function useSiteScope(): [WarehouseScope, (next: WarehouseScope) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [scope, setLocal] = useState(() => readScope(new URLSearchParams(searchParams.toString())));
  const setScope = (next: WarehouseScope) => {
    setLocal(next);
    const params = new URLSearchParams(window.location.search);
    params.delete("co");
    params.delete("grupo");
    for (const code of next.centers) params.append("co", code);
    for (const group of next.groups) params.append("grupo", scopeGroupKey(group));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  return [scope, setScope];
}

/**
 * What the filter sends. Without the DWH, nothing: the selector says «No disponible» and the
 * list still loads. Once the centers arrive, only the ones they know, so an old link does not
 * end in a 422.
 */
function siteScope(scope: WarehouseScope, sites: PriceChangeSite[] | undefined, unavailable: boolean): WarehouseScope {
  if (unavailable) return EMPTY_SCOPE;
  if (!sites) return scope;
  const known = new Map(sites.map((site) => [site.code, site]));
  return {
    centers: scope.centers.filter((code) => known.has(code)),
    groups: scope.groups.filter((group) =>
      known.get(group.center_code)?.warehouses.some((warehouse) => warehouse.classification === group.classification)
    ),
  };
}

/**
 * Comercial's view of the cost changes (2026-12-15): what each change means for the price, never
 * the cost. One row per change and regional, with the optimal price of Food Service, Mayoristas
 * and Masivo Food in their colors. Read only; the filters chain, as in the increase history.
 */
export default function PriceChangesView() {
  const [text, setText] = useState("");
  const [supplier, setSupplier] = useState("");
  const [category, setCategory] = useState("");
  const [month, setMonth] = useState("");
  const [status, setStatus] = useState<IncreaseStatus | "">("");
  const [pending, setPending] = useState(false);
  const [page, setPage] = useState(1);
  const [urlScope, setUrlScope] = useSiteScope();
  const sites = usePriceChangeSites();
  const scope = siteScope(urlScope, sites.data, sites.isError);
  const q = useDebouncedValue(text.trim());
  const filters = { q, supplier, category, month, status, pending, co: scope.centers, group: scope.groups.map(scopeGroupKey) };
  const query = usePriceChanges({ ...filters, page, size: PAGE_SIZE });
  const options = usePriceChangeOptions(filters);
  const searchId = useId();
  const categoryId = useId();
  const monthId = useId();
  const siteId = useId();
  const result = query.data;
  const rows = result?.items ?? [];
  const counts = result?.counts;
  const scoped = scope.centers.length > 0;
  const filtered = q !== "" || supplier !== "" || category !== "" || month !== "" || status !== "" || pending || scoped;

  const categoryOptions = useMemo(() => (options.data?.categories ?? []).map((item) => ({ value: item, label: item })), [options.data]);
  const monthOptions = useMemo(
    () =>
      (options.data?.months ?? []).map((item) => ({
        value: item.month,
        label: monthOptionLabel(formatMonth(item.month), item.references),
      })),
    [options.data]
  );

  /** Every filter sends the list back to its first page. */
  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };
  const chooseStatus = (next: IncreaseStatus) => {
    setStatus((current) => (current === next ? "" : next));
    setPage(1);
  };
  const clear = () => {
    setText("");
    setSupplier("");
    setCategory("");
    setMonth("");
    setStatus("");
    setPending(false);
    setPage(1);
    if (urlScope.centers.length > 0) setUrlScope(EMPTY_SCOPE);
  };
  const changeScope = (next: WarehouseScope) => {
    setUrlScope(next);
    setPage(1);
  };

  return (
    <div className="space-y-3">
      <FilterPanel
        label="Filtros de cambios de precio"
        columns="md:grid-cols-3 xl:grid-cols-5"
        fields={
          <>
            <Field label={SEARCH_TEXTS.general.label} htmlFor={searchId}>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                <Input
                  id={searchId}
                  type="search"
                  value={text}
                  onChange={(event) => change(setText)(event.target.value)}
                  placeholder="Referencia o descripción"
                  className="pl-9"
                />
              </div>
            </Field>
            <IncreaseSupplierFilter className="w-full" suppliers={options.data?.suppliers} value={supplier} onChange={change(setSupplier)} />
            <Field label={FILTER_TEXTS.category.label} htmlFor={categoryId}>
              <Dropdown
                id={categoryId}
                value={category}
                options={categoryOptions}
                onValueChange={change(setCategory)}
                placeholder={FILTER_TEXTS.category.all}
                clearable
                clearLabel={FILTER_TEXTS.category.clear}
                searchable
                searchPlaceholder={FILTER_TEXTS.category.search}
                emptyMessage={FILTER_TEXTS.category.noMatch}
                className="w-full"
              />
            </Field>
            <Field label={FILTER_TEXTS.increaseMonth.label} htmlFor={monthId}>
              <Dropdown
                id={monthId}
                value={month}
                options={monthOptions}
                onValueChange={change(setMonth)}
                placeholder={FILTER_TEXTS.increaseMonth.all}
                clearable
                clearLabel={FILTER_TEXTS.increaseMonth.clear}
                className="w-full"
              />
            </Field>
            <div title={sites.isError ? "El DWH no respondió: no hay lista de C.O. ni de bodegas." : undefined}>
              <Field label="C.O. y bodegas" htmlFor={siteId}>
                <WarehouseScopeSelect
                  id={siteId}
                  centers={sites.data}
                  value={scope}
                  onChange={changeScope}
                  allLabel={FILTER_TEXTS.center.all}
                  panelLabel="C.O. y bodegas de los cambios de precio"
                  loading={sites.isPending}
                  unavailable={sites.isError ? FILTER_UNAVAILABLE : undefined}
                  showRegional
                  // From xl the filter is the last column: the panel opens toward the page.
                  panelClassName="xl:left-auto xl:right-0"
                  note={<p>Sin grupos marcados, el C.O. cuenta todas sus bodegas activas.</p>}
                />
              </Field>
            </div>
          </>
        }
        chips={
          <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
            {(Object.keys(INCREASE_STATUS) as IncreaseStatus[]).map((key) => (
              <ToggleChip key={key} active={status === key} onClick={() => chooseStatus(key)} count={counts?.[key]}>
                {INCREASE_STATUS[key].label}
              </ToggleChip>
            ))}
            <ToggleChip
              active={pending}
              onClick={() => change(setPending)(!pending)}
              count={counts?.pendientes}
              title="SIESA aún no tiene el costo nuevo: las listas todavía no lo reflejan"
            >
              Pendientes en SIESA
            </ToggleChip>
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
      {scoped && (
        <p className="text-xs text-text-secondary">
          Solo referencias activas en esas bodegas; cuentan las alzas nacionales y las de su regional.
        </p>
      )}

      {query.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando los cambios de precio" />
      ) : query.isError && !result ? (
        query.error instanceof ApiError && query.error.status === 403 ? (
          <StatePanel icon={Lock} title="No tienes acceso a los cambios de precio">
            Tu rol en el área no incluye esta vista. Pídela al líder del área.
          </StatePanel>
        ) : (
          <StatePanel
            icon={CloudOff}
            tone="danger"
            title="No se pudieron cargar los cambios de precio"
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                <RefreshCw aria-hidden="true" /> Reintentar
              </Button>
            }
          >
            {errorMessage(query.error)}
          </StatePanel>
        )
      ) : rows.length === 0 ? (
        filtered ? (
          <StatePanel icon={FileX2} title="Ningún cambio coincide con los filtros" action={<Button variant="outline" onClick={clear}>Limpiar filtros</Button>}>
            Prueba con otro texto, otro proveedor o quita algún filtro.
          </StatePanel>
        ) : (
          <StatePanel icon={FileX2} title="Aún no hay cambios de precio">
            Aparecen cuando se aprueba un cambio de costo de un proveedor.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", query.isPlaceholderData && "opacity-60")}>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-max text-left text-sm">
              <caption className="sr-only">Cambios de precio por referencia, con el precio óptimo de cada lista</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" rowSpan={2} className="px-3 py-2 align-bottom">Producto</th>
                  <th scope="col" rowSpan={2} className="px-3 py-2 align-bottom">Incremento</th>
                  <th scope="colgroup" colSpan={LISTS.length} className="border-x border-border px-3 pt-2 pb-1 text-center" title={PRICES_HELP}>
                    Precio óptimo sugerido · sin IVA
                  </th>
                  <th scope="col" rowSpan={2} className="px-3 py-2 text-right align-bottom">Variación</th>
                  <th scope="col" rowSpan={2} className="px-3 py-2 align-bottom">Estado</th>
                </tr>
                <tr>
                  {LISTS.map((list, index) => (
                    <th
                      key={list.key}
                      scope="col"
                      className={cn("px-3 pb-2 text-right normal-case tracking-normal", index === 0 && "border-l border-border", index === LISTS.length - 1 && "border-r border-border")}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                        <ColorDot color={list.color} /> {list.label}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <ChangeRow key={row.id} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">
                {numberFormat.format(result.total)} {result.total === 1 ? "cambio" : "cambios"}
              </span>
              <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={setPage} />
            </div>
          )}
          {query.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(query.error)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ChangeRow({ row }: { row: PriceChange }) {
  const look = row.status ? INCREASE_STATUS[row.status] : null;
  return (
    <tr className="h-10 align-top hover:bg-primary-subtle">
      <td className="max-w-64 px-3 py-2">
        <span className="block truncate" title={row.description ?? undefined}>
          <span className="font-mono text-[13px]">{row.sku}</span>
          {row.description && <span className="text-text-secondary"> · {row.description}</span>}
        </span>
        <span
          className="block truncate text-xs text-text-secondary"
          title={row.unit ? `Precios por ${row.unit.toLowerCase()}` : undefined}
        >
          {[row.supplier_name, row.category].filter(Boolean).join(" · ") || "—"}
        </span>
      </td>
      <td className="whitespace-nowrap px-3 py-2 tabular-nums" title={row.notified_on ? `Notificado el ${formatIncreaseDay(row.notified_on)}` : undefined}>
        {formatIncreaseDay(row.increased_on)}
        {row.regional && <span className="block text-xs text-text-secondary">{row.regional}</span>}
      </td>
      {LISTS.map((list) => (
        <td key={list.key} className="whitespace-nowrap px-3 py-2 text-right">
          <PriceChip value={row.optimal_prices[list.key]} color={list.color} list={list.label} />
        </td>
      ))}
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatChange(row.variation_pct)}</td>
      <td className="px-3 py-2">
        <span className="flex flex-col items-start gap-1">
          {look ? <Badge tone={look.tone}>{row.status_label ?? look.label}</Badge> : "—"}
          {row.is_pending && (
            <Badge tone="info" title="SIESA aún no tiene el costo nuevo: las listas todavía no lo reflejan">
              Pendiente en SIESA
            </Badge>
          )}
        </span>
      </td>
    </tr>
  );
}

/** One list's price in its color; a dash when the product has no margin for that list. */
function PriceChip({ value, color, list }: { value: Decimal | null; color: PaletteKey; list: string }) {
  if (toNumber(value) === null) {
    return (
      <span className="text-text-secondary" title={`Sin margen ${list} para este producto`}>
        —
      </span>
    );
  }
  return (
    <span style={colorStyle(color)} className={cn("inline-flex rounded-sm px-1.5 py-0.5 font-semibold tabular-nums text-text-primary", colorTint)}>
      {formatCop(value!)}
      <span className="sr-only"> en {list}</span>
    </span>
  );
}
