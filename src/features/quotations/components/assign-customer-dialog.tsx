"use client";

import { useId, useState } from "react";
import { Loader2, UserCheck } from "lucide-react";
import { toast } from "sonner";

import BasePicker from "@/shared/components/pickers/base-picker";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useAssignCustomer, useQuotationCustomerBranches, useQuotationPermissions } from "../hooks/use-quotations";
import { choiceFrom } from "../lib/choice-error";
import type { CustomerScope, Quotation } from "../types/quotations.types";
import BranchList from "./branch-list";
import { customerPicker } from "./new-quotation-dialog";

/**
 * «Asignar cliente»: a temporary customer's quotation becomes a SIESA customer's
 * (`POST /customer`, API #185), with the same search as a new quotation. The lines, prices,
 * quantities, local products and the chosen center stay; list, channel, seller and the list
 * action come from the customer, and costs and targets are recalculated, so the page takes the
 * quotation the API answers with. A customer with several branches is quoted for one if chosen;
 * when the API asks for one (422 `elige_sucursal`) only those are offered.
 */
export default function AssignCustomerDialog({
  quotation,
  open,
  onOpenChange,
}: {
  quotation: Quotation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const assign = useAssignCustomer(quotation.id);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && assign.isPending) return;
        onOpenChange(next);
      }}
      isForm
      wide
      title="Asignar cliente"
      description="La cotización pasa al cliente de SIESA: toma su lista, canal y vendedor, y recalcula costos y objetivos. Se conservan las líneas, los precios, las cantidades, los productos creados para cotizar y el C.O."
    >
      {open && <AssignForm quotation={quotation} assign={assign} onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function AssignForm({
  quotation,
  assign,
  onClose,
}: {
  quotation: Quotation;
  assign: ReturnType<typeof useAssignCustomer>;
  onClose: () => void;
}) {
  const id = useId();
  const permissions = useQuotationPermissions();
  const sellerLinked = permissions.data?.seller_linked === true;
  // Whoever sees every customer chooses between all and their own; the rest search their portfolio.
  const canChoose = permissions.data?.sales_scope === "all";
  const [scopeChoice, setScopeChoice] = useState<CustomerScope | null>(null);
  const scope: CustomerScope = canChoose ? (scopeChoice ?? (sellerLinked ? "mine" : "all")) : "mine";
  const [customer, setCustomer] = useState<AutocompleteOption | null>(null);
  const [branch, setBranch] = useState("");
  const [mustChoose, setMustChoose] = useState<{ branches: string[]; detail: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeBranches = Number(customer?.data?.active_branch_count ?? 0);
  const byBranch = customer !== null && (activeBranches > 1 || mustChoose !== null);
  const branches = useQuotationCustomerBranches(byBranch ? customer.value : null);
  const offered = mustChoose ? (branches.data ?? []).filter((item) => mustChoose.branches.includes(item.branch_id)) : (branches.data ?? []);
  const branchOptions = mustChoose && offered.length === 0 ? (branches.data ?? []) : offered;

  const chooseCustomer = (next: AutocompleteOption | null) => {
    setCustomer(next);
    setBranch("");
    setMustChoose(null);
    setError(null);
  };

  const chooseScope = (next: CustomerScope) => {
    setScopeChoice(next);
    chooseCustomer(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!customer) {
      setError("Elige el cliente de SIESA.");
      return;
    }
    if (mustChoose && !branch) {
      setError("Elige la sucursal.");
      return;
    }
    assign.mutate(
      { version: quotation.version, nit: customer.value, branchId: byBranch && branch ? branch : null },
      {
        onSuccess: (updated) => {
          toast.success(`Cotización asignada a ${updated.customer_name}. Costos y objetivos recalculados; tus precios se conservaron.`);
          onClose();
        },
        onError: (failure) => {
          const choices = choiceFrom(failure, "elige_sucursal");
          if (choices) {
            // Not an error to fix by hand: the branches to choose from open below the customer.
            setMustChoose({ branches: choices, detail: errorMessage(failure) });
            setBranch("");
            return;
          }
          setError(errorMessage(failure));
        },
      }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <fieldset disabled={assign.isPending} className="min-w-0 space-y-4">
        {canChoose && sellerLinked && (
          <div role="group" aria-label="Dónde buscar" className="flex flex-wrap gap-2">
            <ToggleChip active={scope === "all"} onClick={() => chooseScope("all")}>
              Todos los clientes
            </ToggleChip>
            <ToggleChip active={scope === "mine"} onClick={() => chooseScope("mine")}>
              Mis clientes
            </ToggleChip>
          </div>
        )}
        <BasePicker key={scope} config={customerPicker(scope)} selected={customer} onSelect={chooseCustomer} onClear={() => chooseCustomer(null)} />
        {byBranch && (
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span id={`${id}-branch-label`} className="text-[13px] font-medium">
                Sucursal
              </span>
              <Badge tone={mustChoose ? "warning" : "info"} className="py-0 text-xs tabular-nums">
                {mustChoose ? `Elige 1 de ${mustChoose.branches.length}` : `${activeBranches} sucursales`}
              </Badge>
            </div>
            <BranchList
              labelledBy={`${id}-branch-label`}
              describedBy={`${id}-branch-hint`}
              branches={branchOptions}
              value={branch}
              onChange={(next) => {
                setBranch(next);
                setError(null);
              }}
              allLabel={mustChoose ? null : "Todo el NIT"}
              isLoading={branches.isPending}
              isError={branches.isError}
              invalid={mustChoose !== null && !branch}
            />
            <p
              id={`${id}-branch-hint`}
              className={cn("text-[13px]", mustChoose && !branch ? "text-warning" : "text-text-secondary")}
              aria-live="polite"
            >
              {mustChoose && !branch
                ? mustChoose.detail
                : branch
                  ? "Los apoyos de esta sucursal reemplazan a los del NIT y a los del grupo empresarial."
                  : "Con todo el NIT, los apoyos de una sucursal no aplican."}
            </p>
          </div>
        )}
      </fieldset>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={assign.isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={assign.isPending || customer === null} className="max-md:h-11">
          {assign.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <UserCheck aria-hidden="true" />} Asignar cliente
        </Button>
      </DialogFooter>
    </form>
  );
}
