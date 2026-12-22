"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { Menu, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator } from "@/shared/components/ui/menu";
import { cn } from "@/shared/lib/utils";

export type SortDirection = "asc" | "desc";

/**
 * A header that sorts its column, like the quoter's: the menu says it in words («Mayor a menor»,
 * «Menor a mayor») and «Quitar el orden» goes back to the default. `aria-sort` says which column
 * is sorted. It knows nothing of who sorts: the orders do it on the server, the lines here.
 */
export default function SortMenuHeader({
  label,
  direction,
  onChange,
  numeric = false,
  help,
  className,
}: {
  label: string;
  /** Null when the table is not sorted by this column. */
  direction: SortDirection | null;
  /** Null takes the order off. */
  onChange: (direction: SortDirection | null) => void;
  /** A column of figures: the header and its menu line up on the right. */
  numeric?: boolean;
  /** What the column holds, ahead of the sort state in the header's tooltip. */
  help?: string;
  className?: string;
}) {
  const Icon = direction === null ? ArrowUpDown : direction === "desc" ? ArrowDown : ArrowUp;
  const words = direction === null ? null : direction === "desc" ? "mayor a menor" : "menor a mayor";
  return (
    <th
      scope="col"
      aria-sort={direction === null ? undefined : direction === "asc" ? "ascending" : "descending"}
      className={cn("px-2 py-1", numeric && "text-right", className)}
    >
      <Menu
        align={numeric ? "end" : "start"}
        trigger={
          <>
            <span>{label}</span>
            <Icon className={cn("size-3 shrink-0", direction ? "text-text-primary" : "text-text-secondary")} aria-hidden="true" />
          </>
        }
        triggerLabel={`Ordenar por ${label.toLowerCase()}${words ? `. Ahora: ${words}` : ""}`}
        triggerTitle={`${help ? `${help}. ` : ""}${words ? `${label}, ordenado: ${words}` : `Ordenar por ${label.toLowerCase()}`}`}
        triggerClassName={cn(
          "inline-flex min-h-7 items-center gap-1 whitespace-nowrap rounded-sm font-semibold uppercase tracking-[0.06em] hover:text-text-primary",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          numeric && "ml-auto",
          direction && "text-text-primary"
        )}
      >
        <MenuRadioGroup
          value={direction ?? ""}
          label={`Orden por ${label.toLowerCase()}`}
          onValueChange={(next) => onChange(next as SortDirection)}
        >
          <MenuRadioItem value="desc">Mayor a menor</MenuRadioItem>
          <MenuRadioItem value="asc">Menor a mayor</MenuRadioItem>
        </MenuRadioGroup>
        {direction && (
          <>
            <MenuSeparator />
            <MenuItem onClick={() => onChange(null)}>Quitar el orden</MenuItem>
          </>
        )}
      </Menu>
    </th>
  );
}
