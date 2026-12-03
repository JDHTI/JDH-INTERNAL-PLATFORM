"use client";

import { useEffect, useMemo, useState } from "react";

import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";
import { Autocomplete, type AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Input } from "@/shared/components/ui/input";

import type { PqrsfSupplierOption } from "../types/pqrsf-public.types";
import { FormField, describedBy } from "./form-field";

export const SUPPLIER_NIT_LIMIT = 30;
export const SUPPLIER_NAME_LIMIT = 300;
const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 350;

interface SearchResult {
  term: string;
  suppliers: PqrsfSupplierOption[];
  error: string | null;
}

/**
 * The supplier involved in an internal request, optional. The search reads the
 * legal supplier master; picking one fills the NIT and the legal name, which
 * stay editable. A supplier the master does not have can just be typed, and a
 * search that fails or is not there yet never blocks the form.
 */
export default function InvolvedSupplierField({
  nit,
  name,
  nitError,
  nameError,
  search,
  onNitChange,
  onNameChange,
  onPick,
}: {
  nit: string;
  name: string;
  nitError?: string;
  nameError?: string;
  search: (term: string, signal?: AbortSignal) => Promise<PqrsfSupplierOption[]>;
  onNitChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onPick: (supplier: PqrsfSupplierOption) => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const term = query.trim();
  const searches = term.length >= MIN_SEARCH_LENGTH;

  useEffect(() => {
    if (!searches) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(term, controller.signal).then(
        (suppliers) => setResult({ term, suppliers, error: null }),
        (error: unknown) => {
          if (!controller.signal.aborted) setResult({ term, suppliers: [], error: errorMessage(error) });
        }
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, searches, search]);

  const isCurrent = searches && result?.term === term;
  const options = useMemo<AutocompleteOption[]>(
    () =>
      isCurrent && result
        ? result.suppliers.map((supplier) => ({
            value: supplier.nit,
            label: supplier.name,
            hint: [`NIT ${supplier.nit}`, supplier.city].filter(Boolean).join(" · "),
          }))
        : [],
    [isCurrent, result]
  );
  // Nothing found, or the search failed: the fields below still take what is typed.
  const emptyText = !isCurrent
    ? undefined
    : result?.error
      ? "No se pudo buscar en el maestro de proveedores. Escribe el NIT y la razón social abajo."
      : `No encontramos proveedores con «${term}». Escribe el NIT y la razón social abajo.`;

  const pick = (option: AutocompleteOption) => {
    const supplier = result?.suppliers.find((item) => item.nit === option.value);
    if (supplier) onPick(supplier);
    setQuery("");
  };

  return (
    <fieldset className="grid min-w-0 gap-x-4 gap-y-5 rounded-md border border-border p-3 sm:col-span-2 sm:grid-cols-2 md:p-4">
      <legend className="px-1 text-sm font-medium">
        Proveedor involucrado <span className="font-normal text-text-secondary">(opcional)</span>
      </legend>
      <p id="pqrsf-supplier-help" className="-mt-2 text-[13px] text-text-secondary sm:col-span-2">
        Si la novedad involucra a un proveedor, búscalo por NIT o razón social. Es opcional.
      </p>

      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <label htmlFor="pqrsf-supplier-search" className="block text-[13px] font-medium leading-[1.4]">
          Buscar proveedor
        </label>
        <Autocomplete
          id="pqrsf-supplier-search"
          value={query}
          onValueChange={setQuery}
          options={options}
          onSelect={pick}
          isLoading={searches && !isCurrent}
          emptyText={emptyText}
          placeholder="Escribe el NIT o parte de la razón social"
          spellCheck={false}
          aria-describedby="pqrsf-supplier-help"
          inputClassName="min-h-11 sm:min-h-9"
        />
      </div>

      <FormField id="pqrsf-supplier-nit" label="NIT del proveedor" optional error={nitError}>
        <Input
          id="pqrsf-supplier-nit"
          name="supplier_nit"
          value={nit}
          inputMode="numeric"
          autoComplete="off"
          maxLength={SUPPLIER_NIT_LIMIT}
          aria-invalid={Boolean(nitError)}
          aria-describedby={describedBy("pqrsf-supplier-nit", false, Boolean(nitError))}
          onChange={(event) => onNitChange(event.target.value)}
          className={cn("min-h-11 sm:min-h-9", nitError && "border-danger")}
        />
      </FormField>

      <FormField id="pqrsf-supplier-name" label="Razón social del proveedor" optional error={nameError}>
        <Input
          id="pqrsf-supplier-name"
          name="supplier_name"
          value={name}
          autoComplete="off"
          maxLength={SUPPLIER_NAME_LIMIT}
          aria-invalid={Boolean(nameError)}
          aria-describedby={describedBy("pqrsf-supplier-name", false, Boolean(nameError))}
          onChange={(event) => onNameChange(event.target.value)}
          className={cn("min-h-11 sm:min-h-9", nameError && "border-danger")}
        />
      </FormField>
    </fieldset>
  );
}
