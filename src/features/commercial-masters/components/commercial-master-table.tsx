"use client";

import { useEffect, useId, useState } from "react";
import { CloudOff, FileSpreadsheet, FileX2, Percent, RefreshCw, Search, X } from "lucide-react";

import HeaderFilter from "@/shared/components/header-filter";
import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { MultiSelect } from "@/shared/components/ui/multi-select";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { toNumber, type Decimal } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import {
  EMPTY_TEXTS,
  FILTER_LOADING,
  HEADER_FILTER_TEXTS,
  MASTER_TEXTS,
  SEARCH_TEXTS,
  centerOptionLabel,
  headerFilterPhrase,
  resultCount,
  supplierOptionLabel,
} from "../config/filter-texts";
import { findCommercialMaster, type DropdownFilter, type MasterColumn } from "../config/masters.config";
import {
  useCanManageProducts,
  useCanSeeProductMargins,
  useCommercialMaster,
  useCustomerFilterOptions,
  useProductFilterOptions,
} from "../hooks/use-commercial-masters";
import type { CommercialMasterKey, SupplierNit } from "../types/commercial-master.types";
import MarginEditDialog from "./margin-edit-dialog";
import MarginUpdaterDialog from "./margin-updater-dialog";
import ProductDialog from "./product-dialog";
import ProductSync from "./product-sync";

const PAGE_SIZE = 50;

/** DESIGN.md §7.3: every search that hits the API waits 350ms after the last key. */
const DEBOUNCE_MS = 350;

/** A `words` filter with fewer characters is not sent: one letter matches half the master. */
const MIN_WORDS_LENGTH = 2;

/**
 * The products master's columns and filters that `productos-margenes` opens (API #165): the
 * margins and the liquor tax. Without it the API sends them empty and ignores the filters, so
 * they are left out instead of showing a column of dashes.
 */
const MARGIN_ONLY_FILTERS = new Set(["has_margin", "has_consumption_tax"]);
const isMarginColumn = (column: MasterColumn) => column.key.startsWith("margin_") || column.key.startsWith("liquor_tax");

const numberFormat = new Intl.NumberFormat("es-CO");
const percentFormat = new Intl.NumberFormat("es-CO", { style: "percent", maximumFractionDigits: 2 });
const pesoFormat = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 2 });

/** The consumption tax groups SIESA uses for liquors and wine. */
const TAX_GROUPS: Record<string, string> = { "0503": "Vino", "0509": "Licores" };

/** Trimmed, with its inner spaces collapsed, as the API reads it. */
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

/**
 * Server-paged table of one general master. The server already lists active
 * rows first and inactive ones last, so the order is never touched here.
 * Products are the exception to read-only: their code opens the product, and
 * managers can edit it or update margins from a file.
 */
export default function CommercialMasterTable({
  masterKey,
  refreshHref,
}: {
  masterKey: CommercialMasterKey;
  /** «Actualización de maestros» in this area, when the person may open it. */
  refreshHref?: string;
}) {
  // Looked up here, not passed down: the definition holds an icon component,
  // which a Server Component cannot hand to a Client Component.
  const definition = findCommercialMaster(masterKey)!;
  // Edits are BI's (`manage` on maestros there): another area with the module only reads.
  const canManage = useCanManageProducts();
  // The margins and the liquor tax have their own permission on products (API #165).
  const seesMargins = useCanSeeProductMargins();
  const hidesMargins = definition.key === "productos" && !seesMargins;
  const master = hidesMargins
    ? {
        ...definition,
        columns: definition.columns.filter((column) => !isMarginColumn(column)),
        filters: definition.filters.filter((filter) => !MARGIN_ONLY_FILTERS.has(filter.param)),
      }
    : definition;
  const texts = MASTER_TEXTS[master.key];
  // The search box and the column headers, by API parameter: what is typed, and what the query
  // sends. The box and the reference column share their parameter, so they are one filter.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [filterValues, setFilterValues] = useState<Record<string, string | string[]>>({});
  const [page, setPage] = useState(1);
  const [openSku, setOpenSku] = useState<string | null>(null);
  const [updatingMargins, setUpdatingMargins] = useState(false);
  const [marginSku, setMarginSku] = useState<string | null>(null);
  const fieldId = useId();
  // The same managers who load the margin file edit one product's margins by hand.
  const editsMargins = master.key === "productos" && canManage;

  // What is typed reaches the query once typing pauses; Enter and the ✕ do not wait.
  useEffect(() => {
    const timer = setTimeout(() => setApplied(typed), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed]);
  const type = (param: string, value: string, now = false) => {
    const next = { ...typed, [param]: value };
    setTyped(next);
    if (now) setApplied(next);
    setPage(1);
  };
  const commit = () => setApplied(typed);

  // The dropdowns' values load once, only where a filter asks for them.
  const wants = (...sources: DropdownFilter["optionsFrom"][]) => master.filters.some((filter) => sources.includes(filter.optionsFrom));
  const options = useProductFilterOptions(wants("suppliers", "categories"));
  const customerOptions = useCustomerFilterOptions(wants("channels", "billing_centers"));
  const loadedOptions: Record<NonNullable<DropdownFilter["optionsFrom"]>, { value: string; label: string }[] | undefined> = {
    suppliers: options.data?.suppliers.map((item) => ({ value: item.code, label: supplierOptionLabel(item.code, item.name) })),
    categories: options.data?.categories.map((category) => ({ value: category, label: category })),
    channels: customerOptions.data?.channels.map((channel) => ({ value: channel, label: channel })),
    billing_centers: customerOptions.data?.billing_centers.map((center) => ({
      value: center.code,
      label: centerOptionLabel(center.code, center.name),
    })),
  };

  // A checklist with nothing or everything ticked is no filter: it sends nothing.
  const sentFilters: Record<string, string | string[]> = {};
  for (const filter of master.filters) {
    const value = filterValues[filter.param];
    if (Array.isArray(value)) {
      const all = filter.optionsFrom ? loadedOptions[filter.optionsFrom]?.length : filter.text.options?.length;
      if (value.length > 0 && value.length !== all) sentFilters[filter.param] = value;
    } else if (value) {
      sentFilters[filter.param] = value;
    }
  }
  const filterColumns = master.columns.filter((column) => column.filter);
  const modeOf = (param: string) => filterColumns.find((column) => column.filter?.param === param)?.filter?.mode;
  for (const [param, text] of Object.entries(applied)) {
    const value = clean(text);
    if (value === "" || (modeOf(param) === "words" && value.length < MIN_WORDS_LENGTH)) continue;
    sentFilters[param] = value;
  }

  const query = useCommercialMaster({ master: master.key, filters: sentFilters, page, size: PAGE_SIZE });
  const result = query.data;
  const rows = result?.items ?? [];
  const filtered =
    Object.values(typed).some((text) => clean(text) !== "") ||
    Object.values(filterValues).some((value) => (Array.isArray(value) ? value.length > 0 : value !== ""));
  // Until the query catches up with what is typed, the table stays: a header being typed in
  // must not unmount under the cursor because an older answer was empty.
  const keepsTable = filtered || Object.keys(sentFilters).length > 0 || query.isPlaceholderData;

  const clearFilters = () => {
    setTyped({});
    setApplied({});
    setFilterValues({});
    setPage(1);
  };

  // «Ningún producto con SKU que empiece por 1234»: what the header filters sent, in words.
  const phrases = filterColumns.flatMap((column) => {
    const value = sentFilters[column.filter!.param];
    return typeof value === "string" ? [headerFilterPhrase(column.label, column.filter!.mode, value)] : [];
  });
  const emptyTitle = phrases.length > 0 ? EMPTY_TEXTS.byColumns(texts.noun, phrases) : EMPTY_TEXTS.byFilters;

  const searchValue = typed[master.searchParam] ?? "";
  const searchColumn = filterColumns.find((column) => column.filter?.param === master.searchParam);
  const searchId = `${fieldId}-${master.searchParam}`;

  return (
    <div className="space-y-4">
      {/* What is done to the whole master, apart from what narrows the list. */}
      {master.key === "productos" && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 empty:hidden">
          <ProductSync canManage={canManage} refreshHref={refreshHref} />
          {canManage && (
            <Button variant="outline" className="max-md:h-11" onClick={() => setUpdatingMargins(true)}>
              {/* The file no longer writes the channel margins (API #222): only notes and liquor tax. */}
              <FileSpreadsheet aria-hidden="true" /> Observaciones e impuesto
            </Button>
          )}
        </div>
      )}
      {/* Up to five filters on products: they wrap under the search instead of squeezing it. Each
          one has its label above (DESIGN.md §7.2), so the controls line up at the bottom. */}
      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end">
        <Field label={texts.search.label} htmlFor={searchId} className="flex-1 lg:min-w-72 lg:max-w-xl">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary"
              aria-hidden="true"
            />
            <Input
              id={searchId}
              type="search"
              autoComplete="off"
              value={searchValue}
              onChange={(event) => type(master.searchParam, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") commit();
              }}
              placeholder={texts.search.placeholder}
              // The browser's own ✕ is hidden: the one below has a name and the same look as the headers'.
              className="pl-9 pr-9 max-md:h-11 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => type(master.searchParam, "", true)}
                aria-label={searchColumn ? HEADER_FILTER_TEXTS.clear(searchColumn.label) : SEARCH_TEXTS.general.clear}
                title={searchColumn ? HEADER_FILTER_TEXTS.clear(searchColumn.label) : SEARCH_TEXTS.general.clear}
                className={cn(
                  "absolute right-1 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary max-md:size-9",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                )}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </Field>
        {master.filters.map((filter) => {
          const raw = filterValues[filter.param];
          const choose = (next: string | string[]) => {
            setFilterValues((current) => ({ ...current, [filter.param]: next }));
            setPage(1);
          };
          const { text: words } = filter;
          const id = `${fieldId}-${filter.param}`;
          const loaded = filter.optionsFrom ? loadedOptions[filter.optionsFrom] : (words.options ?? []);
          const value = typeof raw === "string" ? raw : "";
          return (
            <Field key={filter.param} label={words.label} htmlFor={id} className={filter.optionsFrom ? "lg:w-56" : "lg:w-48"}>
              {filter.multiple ? (
                // A checklist with «Seleccionar todas», to tick several (API #208).
                <MultiSelect
                  id={id}
                  label={filter.multiple.plural}
                  allLabel={loaded ? words.all : FILTER_LOADING}
                  allWord={filter.multiple.allWord}
                  options={(loaded ?? []).map((option) => option.value)}
                  value={Array.isArray(raw) ? raw : []}
                  onValueChange={choose}
                  selectAll
                  disabled={!loaded}
                />
              ) : filter.optionsFrom ? (
                // Long lists from the API: the same dropdown as the other filters, with a search box
                // inside that narrows the list.
                <Dropdown
                  id={id}
                  value={value}
                  onValueChange={choose}
                  options={[{ value: "", label: words.all }, ...(loaded ?? [])]}
                  placeholder={loaded ? words.all : FILTER_LOADING}
                  disabled={!loaded}
                  aria-label={words.label}
                  searchable
                  searchPlaceholder={words.search}
                  emptyMessage={words.noMatch}
                />
              ) : (
                <Dropdown
                  id={id}
                  value={value}
                  onValueChange={choose}
                  options={[{ value: "", label: words.all }, ...(loaded ?? [])]}
                  aria-label={words.label}
                />
              )}
            </Field>
          );
        })}
        {filtered && (
          <Button variant="ghost" onClick={clearFilters}>
            {EMPTY_TEXTS.clearAll}
          </Button>
        )}
      </div>

      {/* The total, read out when a query ends: the table changes without moving the focus. */}
      <p role="status" className="sr-only">
        {result && !query.isFetching ? resultCount(result.total) : ""}
      </p>

      {query.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label={`Cargando ${master.name}`} />
      ) : query.isError && !result ? (
        <LoadError name={master.name} error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 && !keepsTable ? (
        <StatePanel icon={FileX2} title={`Aún no hay registros en ${master.name.toLowerCase()}`}>
          Los datos llegan cuando termina la sincronización de maestros y la importación de Excel.
        </StatePanel>
      ) : (
        <div className="space-y-3">
          {/* With the sticky actions column, scrolling to a focused control stops short of it:
              otherwise the last header's ✕ lands under that column, hidden and unclickable. */}
          <div className={cn("overflow-x-auto rounded-lg border border-border bg-surface", editsMargins && "scroll-pr-14")}>
            <table className="w-full min-w-max text-left text-sm">
              <caption className="sr-only">{master.name}</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  {master.columns.map((column) =>
                    column.filter ? (
                      <HeaderFilter
                        key={column.key}
                        label={column.label}
                        mode={column.filter.mode}
                        value={typed[column.filter.param] ?? ""}
                        onChange={(value, now) => type(column.filter!.param, value, now)}
                        onCommit={commit}
                        texts={HEADER_FILTER_TEXTS}
                        className={alignment(column)}
                      />
                    ) : (
                      <th key={column.key} scope="col" className={cn("px-3 py-2", alignment(column))}>
                        {column.label}
                      </th>
                    )
                  )}
                  {editsMargins && (
                    <th scope="col" className="sticky right-0 w-14 bg-canvas-subtle px-3 py-2">
                      <span className="sr-only">Acciones</span>
                    </th>
                  )}
                </tr>
              </thead>
              {/* The previous rows stay, dimmed, while the next answer loads; the header does not. */}
              <tbody className={cn("divide-y divide-border", query.isPlaceholderData && "opacity-60")}>
                {rows.length === 0 ? (
                  // Inside the table, so the header with the filter being typed stays on screen.
                  <tr>
                    <td colSpan={master.columns.length + (editsMargins ? 1 : 0)} className="p-0">
                      <StatePanel
                        icon={FileX2}
                        title={emptyTitle}
                        action={<Button variant="outline" onClick={clearFilters}>{EMPTY_TEXTS.clearAll}</Button>}
                        // Pinned to the left: on a wide master the middle of the row is off screen.
                        className="sticky left-0 w-fit max-w-[min(40rem,85vw)] rounded-none border-0"
                      >
                        {EMPTY_TEXTS.hint}
                      </StatePanel>
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr
                      key={master.rowKey.map((key) => String(row[key] ?? "")).join("|")}
                      // An inactive row stays in the list, muted: the Estado column still says so in words.
                      className={cn("h-10 hover:bg-primary-subtle", row.is_active === false && "opacity-60")}
                    >
                      {master.columns.map((column) => (
                        <td key={column.key} className={cn("px-3 py-2", alignment(column), column.kind === "mono" && "font-mono text-[13px]")}>
                          <Cell column={column} value={row[column.key]} row={row} onOpenSku={setOpenSku} />
                        </td>
                      ))}
                      {editsMargins && (
                        <td className="sticky right-0 bg-surface px-2 py-1 text-right">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setMarginSku(String(row.sku))}
                            aria-label={`Editar márgenes de ${String(row.sku)}`}
                            title="Editar márgenes"
                          >
                            <Percent aria-hidden="true" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {result && rows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">{resultCount(result.total)}</span>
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

      {master.key === "productos" && (
        <>
          <ProductDialog sku={openSku} canManage={canManage} seesMargins={seesMargins} onClose={() => setOpenSku(null)} />
          <MarginUpdaterDialog open={updatingMargins} onClose={() => setUpdatingMargins(false)} />
          <MarginEditDialog sku={marginSku} onClose={() => setMarginSku(null)} />
        </>
      )}
    </div>
  );
}

const alignment = (column: MasterColumn) =>
  column.kind === "count" || column.kind === "pct" || column.kind === "points" || column.kind === "money" ? "text-right tabular-nums" : "";

function Cell({
  column,
  value,
  row,
  onOpenSku,
}: {
  column: MasterColumn;
  value: unknown;
  /** The whole row, for the cells that read two fields. */
  row: Record<string, unknown>;
  onOpenSku: (sku: string) => void;
}) {
  switch (column.kind) {
    case "supplier": {
      // The name, with the code under it; an older API without the name still shows the code.
      const code = typeof row.commercial_supplier_code === "string" ? row.commercial_supplier_code : null;
      if (!value && !code) return "—";
      return (
        <span className="block max-w-64">
          <span className="block truncate" title={typeof value === "string" ? value : undefined}>{typeof value === "string" && value ? value : code}</span>
          {value && code ? <span className="block font-mono text-xs text-text-secondary">{code}</span> : null}
        </span>
      );
    }
    case "points":
      return toNumber(value as Decimal | null) === null ? "—" : `${numberFormat.format(Number(value))} %`;
    case "money": {
      const amount = toNumber(value as Decimal | null);
      return amount === null || amount <= 0 ? "—" : pesoFormat.format(amount);
    }
    case "tax_group":
      return typeof value === "string" && value ? `${value}${TAX_GROUPS[value] ? ` · ${TAX_GROUPS[value]}` : ""}` : "—";
    case "active":
      return value ? <Badge tone="success">Activo</Badge> : <Badge>Inactivo</Badge>;
    // Decimals arrive as strings or numbers depending on the field.
    case "count":
      return toNumber(value as Decimal | null) === null ? "—" : numberFormat.format(Number(value));
    case "pct":
      return toNumber(value as Decimal | null) === null ? "—" : percentFormat.format(Number(value));
    case "sku":
      return typeof value === "string" && value !== "" ? (
        <button
          type="button"
          onClick={() => onOpenSku(value)}
          aria-label={`Ver el producto ${value}`}
          className="rounded-sm font-mono text-[13px] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {value}
        </button>
      ) : (
        "—"
      );
    case "nits":
      return <Nits nits={Array.isArray(value) ? (value as SupplierNit[]) : []} />;
    default:
      return value === null || value === undefined || value === "" ? "—" : String(value);
  }
}

/** The primary NIT first; one that was never confirmed says so instead of looking settled. */
function Nits({ nits }: { nits: SupplierNit[] }) {
  if (nits.length === 0) return "—";
  const ordered = [...nits].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
  return (
    // Wrapped at a fixed width: a supplier can have ten NITs, which on one line stretch the column
    // across several screens.
    <span className="flex max-w-md flex-wrap gap-x-3 gap-y-1">
      {ordered.map((item) => (
        <span key={item.nit} className="whitespace-nowrap font-mono text-[13px]">
          {item.nit}
          {item.is_primary && <span className="font-sans text-xs text-text-secondary"> principal</span>}
          {!item.confirmed && <span className="font-sans text-xs text-warning"> sin confirmar</span>}
        </span>
      ))}
    </span>
  );
}

function LoadError({ name, error, onRetry }: { name: string; error: Error; onRetry: () => void }) {
  const status = error instanceof ApiError ? error.status : null;
  const title =
    status === 404
      ? "Este maestro todavía no está disponible"
      : status === 429
        ? "Demasiadas consultas seguidas"
        : `No se pudo cargar ${name.toLowerCase()}`;
  const description =
    status === 404
      ? "El API aún no publica estos datos. Cuando se despliegue, aparecerán aquí sin cambios en esta pantalla."
      : status === 429
        ? "Espera unos segundos y vuelve a intentarlo."
        : errorMessage(error);
  return (
    <StatePanel
      icon={CloudOff}
      tone="danger"
      title={title}
      action={
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Reintentar
        </Button>
      }
    >
      {description}
    </StatePanel>
  );
}
