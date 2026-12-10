"use client";

import { useId, useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";

import type { QuotationCustomerBranch } from "../types/quotations.types";

/** From this many branches the list gets a search box. */
const SEARCH_FROM = 8;

/** Case and accents aside: "medellin" finds "Medellín". */
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * A customer's branches to quote one of them, as a list inside the form instead of a dropdown:
 * each branch wraps over two lines (code and name; city, channel and seller), never cut. The
 * dialog keeps its natural height and only this list scrolls when there are many. The empty value
 * is `allLabel` («Todo el NIT»), offered first unless a branch has to be chosen.
 */
export default function BranchList({
  labelledBy,
  describedBy,
  branches,
  value,
  onChange,
  allLabel,
  isLoading,
  isError,
  invalid,
}: {
  labelledBy: string;
  describedBy?: string;
  branches: QuotationCustomerBranch[];
  value: string;
  onChange: (value: string) => void;
  /** Null when the whole NIT is not an option (the branches have different lists or channels). */
  allLabel: string | null;
  isLoading: boolean;
  isError: boolean;
  invalid?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");

  if (isLoading) {
    return <div className="h-24 animate-pulse rounded-md bg-canvas-subtle" aria-busy="true" aria-label="Cargando sucursales" />;
  }
  if (isError) {
    return <p className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">No se pudieron cargar las sucursales. Cierra y vuelve a elegir el cliente.</p>;
  }

  const needle = fold(query.trim());
  const shown =
    needle === ""
      ? branches
      : branches.filter((branch) =>
          fold([branch.branch_id, branch.establishment_name, branch.branch_name, branch.city, branch.salesperson_name].filter(Boolean).join(" ")).includes(
            needle
          )
        );

  const option = (key: string, checked: boolean, title: React.ReactNode, detail: string | null) => (
    <label
      key={key}
      className={cn(
        "flex cursor-pointer items-start gap-3 px-3 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring",
        checked ? "bg-primary-subtle" : "hover:bg-canvas-subtle"
      )}
    >
      <input
        type="radio"
        name={`${id}-branch`}
        checked={checked}
        onChange={() => onChange(key)}
        className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
      />
      <span className="min-w-0 flex-1 break-words">
        <span className="block text-sm font-medium">{title}</span>
        {detail && <span className="block text-[13px] text-text-secondary">{detail}</span>}
      </span>
    </label>
  );

  return (
    <div className="space-y-2">
      {branches.length > SEARCH_FROM && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Código, nombre, ciudad o vendedor"
            aria-label="Buscar sucursal"
            className="pl-9 max-md:h-11"
          />
        </div>
      )}
      <div
        role="radiogroup"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className={cn(
          "max-h-64 divide-y divide-border overflow-y-auto overscroll-contain rounded-md border [scrollbar-width:thin]",
          invalid ? "border-warning" : "border-border-control"
        )}
      >
        {allLabel !== null && needle === "" && option("", value === "", allLabel, "Aplica el apoyo del NIT y, si no hay, el del grupo.")}
        {shown.map((branch) =>
          option(
            branch.branch_id,
            value === branch.branch_id,
            <>
              <span className="font-mono">{branch.branch_id}</span>
              {` · ${branch.establishment_name || branch.branch_name || "Sin nombre"}`}
              {!branch.is_active && <span className="font-normal text-text-secondary"> · inactiva</span>}
            </>,
            [branch.city, branch.channel, branch.salesperson_name && `Vendedor: ${branch.salesperson_name}`].filter(Boolean).join(" · ") || null
          )
        )}
        {shown.length === 0 && <p className="px-3 py-2 text-sm text-text-secondary">Ninguna sucursal coincide.</p>}
      </div>
    </div>
  );
}
