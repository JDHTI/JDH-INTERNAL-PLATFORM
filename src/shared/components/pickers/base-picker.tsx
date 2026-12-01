"use client";

import { useId, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { Autocomplete, type AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage, type Query } from "@/shared/lib/api-client";
import { Button } from "@/shared/components/ui/button";
import { getPickerPage, nextPickerPage } from "./base-picker.service";

type Row = Record<string, unknown>;

export interface BasePickerConfig {
  label: string;
  placeholder: string;
  endpoint: string;
  /** Extra filters the endpoint takes besides `q` and paging, e.g. `{ scope: "mine" }`. */
  query?: Query;
  /**
   * Characters typed before asking the API. 0 lists on focus with nothing
   * typed, for a short list such as a seller's own customers.
   */
  minChars?: number;
  /**
   * Pause after typing before asking, in ms. DESIGN.md §7.3 sets 350 for every
   * search; an endpoint that is indexed and answers fast can ask for less.
   */
  debounceMs?: number;
  /** What the open list says when the endpoint finds nothing. */
  emptyText?: string;
  /** One option per distinct value: the masters repeat a NIT once per branch. */
  toOption: (row: Row) => AutocompleteOption;
  /**
   * An option made from the typed text itself, listed first, for a filter that
   * takes a value the endpoint does not list (the NIT that invoiced). Null when
   * the text is not one.
   */
  typedOption?: (text: string) => AutocompleteOption | null;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

export const CUSTOMER_PICKER: BasePickerConfig = {
  label: "Cliente",
  placeholder: "Nombre, NIT o grupo",
  endpoint: "/commercial/customers",
  toOption: (row) => ({
    value: text(row.nit),
    label: text(row.legal_name) || text(row.establishment_name) || text(row.nit),
    // The search also finds by business group: the hint says why a customer came up.
    hint: [`NIT ${text(row.nit)}`, text(row.business_group) && `Grupo ${text(row.business_group)}`].filter(Boolean).join(" · "),
  }),
};

export const SUPPLIER_PICKER: BasePickerConfig = {
  label: "Proveedor",
  placeholder: "Nombre o código",
  endpoint: "/commercial/suppliers",
  toOption: (row) => ({
    value: text(row.code),
    label: text(row.name) || text(row.code),
    hint: `Código ${text(row.code)}`,
  }),
};

export const PRODUCT_PICKER: BasePickerConfig = {
  label: "Referencia",
  placeholder: "SKU o descripción",
  endpoint: "/commercial/products",
  toOption: (row) => ({
    value: text(row.sku),
    label: text(row.sku),
    hint: text(row.description) || undefined,
  }),
};

const MIN_CHARS = 2;

/**
 * A search field with suggestions from a paged endpoint (the masters, the
 * quotation customers). Once a value is chosen it shows as a removable chip,
 * so the choice is always visible. Requests wait for typing to pause and, by
 * default, for two characters: the endpoints are rate limited.
 */
export default function BasePicker({
  config,
  selected,
  onSelect,
  onClear,
  hideLabel = false,
}: {
  config: BasePickerConfig;
  selected: AutocompleteOption | null;
  onSelect: (option: AutocompleteOption) => void;
  onClear: () => void;
  /** In a filter row whose other fields name themselves by placeholder: the label stays for screen readers. */
  hideLabel?: boolean;
}) {
  const id = useId();
  const [input, setInput] = useState("");
  const q = useDebouncedValue(input.trim(), config.debounceMs);
  const enabled = selected === null && q.length >= (config.minChars ?? MIN_CHARS);

  const suggestions = useInfiniteQuery({
    queryKey: ["base-picker", config.endpoint, config.query ?? {}, q],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => getPickerPage(config.endpoint, q, pageParam, config.query),
    getNextPageParam: nextPickerPage,
    enabled,
    staleTime: 60_000,
    retry: false,
  });
  const seen = new Set<string>();
  const options = (suggestions.data?.pages.flatMap(page => page.items) ?? []).map(config.toOption)
    .filter(option => option.value !== "" && !seen.has(option.value) && seen.add(option.value));
  const currentInput = enabled && input.trim() === q;
  const typed = selected === null ? (config.typedOption?.(input.trim()) ?? null) : null;
  const shown = [...(typed ? [typed] : []), ...(currentInput ? options.filter((option) => option.value !== typed?.value) : [])];

  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "block text-[13px] font-medium"}>
        {config.label}
      </label>
      {selected ? (
        <div className="flex h-9 items-center justify-between gap-2 rounded-md border border-border-control bg-canvas-subtle pl-2.5 pr-1 text-sm">
          <span className="min-w-0 truncate">
            <span className="font-medium">{selected.label}</span>
            {selected.hint && <span className="text-text-secondary"> · {selected.hint}</span>}
          </span>
          <button
            type="button"
            onClick={() => {
              setInput("");
              onClear();
            }}
            aria-label={`Quitar ${config.label.toLowerCase()}: ${selected.label}`}
            className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <><Autocomplete
          id={id}
          value={input}
          onValueChange={setInput}
          options={shown}
          isLoading={enabled && suggestions.isFetching}
          emptyText={currentInput && suggestions.isSuccess && !typed ? (config.emptyText ?? "Sin coincidencias. Prueba con el NIT o menos palabras del nombre.") : undefined}
          onSelect={(option) => {
            setInput("");
            onSelect(option);
          }}
          placeholder={config.placeholder}
        />
        {currentInput && suggestions.isError && <p role="alert" className="text-xs text-danger">{errorMessage(suggestions.error)} <Button size="sm" variant="ghost" onClick={() => void suggestions.refetch()}>Reintentar</Button></p>}
        {currentInput && suggestions.hasNextPage && <Button size="sm" variant="outline" disabled={suggestions.isFetchingNextPage} onClick={() => void suggestions.fetchNextPage()}>{suggestions.isFetchingNextPage ? "Cargando…" : "Cargar más coincidencias"}</Button>}
        {currentInput && suggestions.isSuccess && options.length > 0 && <p className="text-xs text-text-secondary">{options.length} opciones cargadas. {suggestions.hasNextPage ? "Hay más resultados; precisa el nombre o NIT o carga la siguiente página." : "Busca por nombre o NIT y elige una opción."}</p>}
        </>
      )}
    </div>
  );
}
