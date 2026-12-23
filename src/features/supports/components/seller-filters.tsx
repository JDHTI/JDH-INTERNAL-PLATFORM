"use client";

import { useId, useState } from "react";

import PickedChip from "@/shared/components/pickers/picked-chip";
import { Autocomplete, type AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Button } from "@/shared/components/ui/button";

import type { useSupportSalespeople } from "../hooks/use-supports";
import { keepWhatBelongs, sellerOptions, type SellerFilter } from "../lib/seller-filter";
import type { SupportSalesperson } from "../types/support.types";
import FilterSelect from "./filter-select";

const NOBODY: SupportSalesperson[] = [];

/**
 * The regional, the team and the seller of the supports' customers, chained over the API's short
 * list of salespeople. No box of its own: its three fields are the last cells of the master's
 * filter grid, and its error takes the row under them.
 */
export default function SellerFilters({
  value,
  onChange,
  people: query,
}: {
  value: SellerFilter;
  onChange: (next: SellerFilter) => void;
  people: ReturnType<typeof useSupportSalespeople>;
}) {
  const people = query.data ?? NOBODY;
  const { regionals, teams, sellers } = sellerOptions(people, value);
  const loading = query.isPending;
  const disabled = query.data === undefined;
  const choose = (change: Partial<SellerFilter>) => onChange(keepWhatBelongs(people, { ...value, ...change }));
  const seller = people.find((person) => person.code === value.code);

  return (
    <>
      <Choice label="Regional del vendedor" all="Todas las regionales" options={regionals} value={value.regional} onChange={(regional) => choose({ regional })} loading={loading} disabled={disabled} />
      <Choice label="Equipo del vendedor" all="Todos los equipos" options={teams} value={value.team} onChange={(team) => choose({ team })} loading={loading} disabled={disabled} />
      <SellerPicker
        sellers={sellers}
        selected={value.code === "" ? null : seller ? optionOf(seller) : { value: value.code, label: value.code }}
        onChange={(code) => choose({ code })}
        loading={loading}
        disabled={disabled}
      />
      {query.isError && query.data === undefined && (
        <p role="alert" className="col-span-full flex flex-wrap items-center gap-2 text-[13px] text-danger">
          No se pudo cargar la lista de vendedores.
          <Button variant="outline" size="sm" className="max-md:h-11" disabled={query.isFetching} onClick={() => void query.refetch()}>
            {query.isFetching ? "Cargando" : "Reintentar"}
          </Button>
        </p>
      )}
    </>
  );
}

function Choice({
  label,
  all,
  options,
  value,
  onChange,
  loading,
  disabled,
}: {
  label: string;
  /** What the control reads with nothing chosen. */
  all: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  loading: boolean;
  disabled: boolean;
}) {
  // The chosen one still reads while the list it came from is being asked again.
  const shown = value === "" || options.includes(value) ? options : [value, ...options];
  return (
    <FilterSelect
      label={label}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      options={[{ value: "", label: loading ? "Cargando…" : all }, ...shown.map((option) => ({ value: option, label: option }))]}
    />
  );
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const optionOf = (person: SupportSalesperson): AutocompleteOption => ({
  value: person.code,
  label: person.name ?? `Vendedor ${person.code}`,
  hint: [`Código ${person.code}`, person.team, !person.is_active && "inactivo"].filter(Boolean).join(" · "),
});

/** The seller, by name or code: the look of the customer's and the supplier's search, over the list already loaded. */
function SellerPicker({
  sellers,
  selected,
  onChange,
  loading,
  disabled,
}: {
  sellers: SupportSalesperson[];
  selected: AutocompleteOption | null;
  onChange: (code: string) => void;
  loading: boolean;
  disabled: boolean;
}) {
  const id = useId();
  const [input, setInput] = useState("");
  const typed = fold(input.trim());
  const options = sellers.filter((person) => fold(`${person.name ?? ""} ${person.code}`).includes(typed)).map(optionOf);
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium">Vendedor</label>
      {selected ? (
        <PickedChip label="Vendedor" selected={selected} onClear={() => onChange("")} />
      ) : (
        <Autocomplete
          id={id}
          value={input}
          onValueChange={setInput}
          options={options}
          emptyText="Ningún vendedor coincide."
          onSelect={(option) => {
            setInput("");
            onChange(option.value);
          }}
          disabled={disabled}
          placeholder={loading ? "Cargando…" : "Nombre o código"}
        />
      )}
    </div>
  );
}
