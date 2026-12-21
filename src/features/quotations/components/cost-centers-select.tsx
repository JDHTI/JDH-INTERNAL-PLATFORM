"use client";

import { Loader2 } from "lucide-react";

import { Badge } from "@/shared/components/ui/badge";
import {
  WarehouseScopeSelect,
  centerGroups,
  scopeCentersLabel,
  scopeCodes,
  scopeGroupKey,
} from "@/shared/components/warehouse-scope-select";

import { useBillingCenters, useCostCentersComparison } from "../hooks/use-quotations";
import type { BillingCenter, Quotation, WarehouseGroup } from "../types/quotations.types";

export const NATIONAL_LABEL = "Nacional";

/** Where the cost comes from: the centers by code (none is Nacional) and the warehouse groups ticked inside them. */
export interface CostChoice {
  centers: string[];
  groups: WarehouseGroup[];
}

const groupKeys = (choice: CostChoice) => choice.groups.map(scopeGroupKey).sort().join();

export const sameChoice = (a: CostChoice, b: CostChoice) => a.centers.join() === b.centers.join() && groupKeys(a) === groupKeys(b);

/**
 * What the quotation has chosen. Before the groups existed a quotation kept loose warehouses
 * (`cost_warehouses`, `cost_warehouse_groups` empty): each one turns its group on, by the class
 * the centers master gives it. Applying again sends the whole groups.
 */
export function quotationChoice(
  quotation: Pick<Quotation, "cost_centers" | "cost_warehouses" | "cost_warehouse_groups">,
  centers: BillingCenter[] | undefined
): CostChoice {
  const chosen = quotation.cost_warehouse_groups ?? [];
  if (chosen.length > 0 || (quotation.cost_warehouses ?? []).length === 0) {
    return { centers: quotation.cost_centers, groups: chosen.map(({ center_code, classification }) => ({ center_code, classification })) };
  }
  const loose = new Set(quotation.cost_warehouses);
  const groups = (centers ?? [])
    .filter((center) => quotation.cost_centers.includes(center.code))
    .flatMap((center) =>
      centerGroups(center)
        .filter((group) => group.codes.some((code) => loose.has(code)))
        .map((group) => ({ center_code: center.code, classification: group.classification }))
    );
  return { centers: quotation.cost_centers, groups };
}

/** How a choice reads: "Nacional", "001 · ANTIOQUIA" or "001 · ANTIOQUIA, 003 · CENTRO". */
export function costCentersLabel(codes: string[], centers: BillingCenter[] | undefined): string {
  return scopeCentersLabel(codes, centers, NATIONAL_LABEL);
}

/** The short form, by code, with each center's ticked groups: "001 · principales, promocionales; 003". */
export function costChoiceCodes(choice: CostChoice): string {
  return scopeCodes(choice, NATIONAL_LABEL);
}

/**
 * Where the cost of every line comes from: Nacional, alone, or one or more operation centers,
 * each with its warehouse groups (the shared panel). Ticking principal or one-off groups
 * narrows the center to them, ticking none keeps its usual ones; the promotional group adds on
 * top. With two or more centers ticked, the panel asks the API which one costs the most for
 * this quotation's references and marks it, before anything is applied.
 */
export default function CostCentersSelect({
  id,
  quotation,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  quotation: Pick<Quotation, "id" | "version">;
  value: CostChoice;
  onChange: (choice: CostChoice) => void;
  disabled?: boolean;
}) {
  const centers = useBillingCenters();
  const comparison = useCostCentersComparison(quotation.id, quotation.version, value.centers, value.groups);
  const costliest = value.centers.length > 1 ? comparison.data?.highest ?? null : null;
  const several = value.centers.length > 1;

  return (
    <WarehouseScopeSelect
      id={id}
      centers={centers.data}
      value={value}
      onChange={onChange}
      allLabel={NATIONAL_LABEL}
      panelLabel="C.O. del costo"
      loading={centers.isPending}
      unavailable={centers.isError ? "No se pudieron cargar los C.O." : undefined}
      disabled={disabled}
      centerExtra={(center) => (
        <>
          {costliest === center.code && (
            <Badge tone="warning" className="shrink-0 px-1.5 py-0 text-xs">Más costoso</Badge>
          )}
          {several && value.centers.includes(center.code) && comparison.isFetching && (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-text-secondary" aria-hidden="true" />
          )}
        </>
      )}
      note={
        <p>
          Sin grupos principales ni puntuales marcados, el C.O. usa sus bodegas de siempre. Las promocionales se suman a ellas:
          cuentan en las existencias y, si tienen existencia, entran al mayor costo. En SIESA el costo promedio es por
          instalación, así que las bodegas cambian sobre todo qué existencias cuentan.
        </p>
      }
      live={costliest ? `Más costoso: ${costCentersLabel([costliest], centers.data)}` : ""}
    />
  );
}
