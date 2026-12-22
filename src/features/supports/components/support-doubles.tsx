"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown } from "lucide-react";

import { Badge, badgeVariants } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import { useCalcMethodLabel } from "../hooks/use-supports";
import { choiceLabel, formatDay, supportValueText } from "../lib/format";
import type { CustomerLevel, DoubleSupport, SupplierSupport } from "../types/support.types";

const LEVEL_LABELS: Record<CustomerLevel, string> = { grupo: "Grupo", nit: "NIT", sucursal: "Sucursal" };

const doubleCount = (support: SupplierSupport) => support.double_count ?? 0;

/** A group's own row counts its customers with a support of their own; the rest, the supports of the reference. */
function doublesText(support: SupplierSupport): string {
  const count = doubleCount(support);
  if (support.customer_level === "grupo") return count === 1 ? "1 cliente con apoyo propio" : `${count.toLocaleString("es-CO")} clientes con apoyo propio`;
  return `${(count + 1).toLocaleString("es-CO")} apoyos para esta referencia`;
}

/** Which one applies: the most specific wins, sucursal over NIT over group. */
function whichApplies({ customer_level: level, doubles = [] }: SupplierSupport): string {
  const has = (other: CustomerLevel) => doubles.some((item) => item.level === other);
  if (level === "grupo") return "Para esos clientes aplica su propio apoyo, no el del grupo.";
  if (level === "sucursal") {
    return `Para esta sucursal aplica el suyo, no el ${has("nit") ? (has("grupo") ? "del NIT ni el del grupo" : "del NIT") : "del grupo"}.`;
  }
  return [
    has("grupo") && "Para este cliente aplica el del NIT, no el del grupo.",
    has("sucursal") && "En las sucursales con apoyo propio aplica el de la sucursal, no el del NIT.",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * The supports the same customer has for the same reference at another level (API's `doubles`), and
 * which one applies. It only informs: nothing is blocked. Not «Conflictos», which are two supports
 * of the same level that cross.
 */
export function DoublesList({ support, onOpen }: { support: SupplierSupport; /** Opens another support's detail; without it they are only listed. */ onOpen?: (id: string) => void }) {
  const methodLabel = useCalcMethodLabel();
  const doubles = support.doubles ?? [];
  const missing = doubleCount(support) - doubles.length;
  return (
    <div className="space-y-2 text-sm">
      <p>{whichApplies(support)}</p>
      <ul className="divide-y divide-border rounded-md border border-border">
        {doubles.map((item) => (
          <li key={item.id} className="flex items-start gap-2 px-2.5 py-2">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="flex items-center gap-1.5">
                <Badge tone="neutral" className="shrink-0 px-1.5 py-0 text-xs">{LEVEL_LABELS[item.level]}</Badge>
                <span className="min-w-0 truncate font-medium" title={whoOf(item)}>{whoOf(item)}</span>
              </p>
              <p className="text-xs text-text-secondary">
                {methodLabel(item.calc_method)} · <span className="tabular-nums">{valueOf(item)}</span>
              </p>
              <p className="text-xs tabular-nums text-text-secondary">
                {formatDay(item.valid_from)} a {item.valid_to ? formatDay(item.valid_to) : "indefinido"}
              </p>
            </div>
            {onOpen && (
              <Button variant="ghost" size="sm" className="max-md:h-11" onClick={() => onOpen(item.id)} aria-label={`Ver el apoyo de ${LEVEL_LABELS[item.level].toLowerCase()} ${whoOf(item)}`}>
                Ver
              </Button>
            )}
          </li>
        ))}
      </ul>
      {missing > 0 && (
        <p className="text-xs text-text-secondary">
          Se muestran {doubles.length}; {missing === 1 ? "falta 1" : `faltan ${missing.toLocaleString("es-CO")}`}.
        </p>
      )}
    </div>
  );
}

/** The master's chip for a support with doubles; it opens the list. */
export function DoublesBadge({ support, onOpen }: { support: SupplierSupport; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  if (doubleCount(support) === 0) return null;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={cn(
          badgeVariants({ tone: "warning" }),
          // The status column is narrow: small and without an icon, the text takes two lines.
          "whitespace-normal px-1.5 text-left text-xs leading-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
        )}
      >
        {doublesText(support)}
        <ChevronDown className={cn("transition-transform duration-150", open && "rotate-180")} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup className="max-h-[min(24rem,var(--available-height))] w-88 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border border-border bg-surface-raised p-3 text-text-primary shadow-modal outline-none [scrollbar-width:thin]">
            <Popover.Title className="mb-1 text-sm font-semibold">{doublesText(support)}</Popover.Title>
            <DoublesList
              support={support}
              onOpen={(id) => {
                setOpen(false);
                onOpen(id);
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function whoOf(item: DoubleSupport): string {
  if (item.level === "grupo") return item.customer_group ?? "Grupo empresarial";
  const name = item.customer_name ?? (item.customer_nit ? `NIT ${item.customer_nit}` : "Cliente");
  return item.level === "sucursal" && item.customer_branch_id ? `${name} · ${item.customer_branch_id}` : name;
}

/** «$ 2.800 por caja»; a percentage has no unit. */
function valueOf(item: DoubleSupport): string {
  const text = supportValueText({ ...item, target_margin_pct: null });
  return text.startsWith("$") && item.value_unit ? `${text} por ${choiceLabel("value_unit", item.value_unit).toLowerCase()}` : text;
}
