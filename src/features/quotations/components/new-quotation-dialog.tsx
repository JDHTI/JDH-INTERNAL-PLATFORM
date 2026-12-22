"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import BasePicker, { type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogBody, DialogError, DialogPinnedFooter } from "@/shared/components/ui/dialog";
import { Field } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { SearchableDropdown } from "@/shared/components/ui/searchable-dropdown";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";
import { useProductFilterOptions } from "@/features/commercial-masters/hooks/use-commercial-masters";

import { useCreateQuotation, useQuotationCustomerBranches, useQuotationPermissions } from "../hooks/use-quotations";
import { choiceFrom } from "../lib/choice-error";
import { delegatedSellersText } from "../lib/delegation";
import { WINDOW_OPTIONS } from "../lib/format";
import { MAX_SEED_SUPPLIERS, QUOTATIONS_BASE, type QuotationSeed } from "../services/quotations.service";
import type { CustomerScope, Quotation, WindowMonths } from "../types/quotations.types";
import BillingCenterSelect from "./billing-center-select";
import BranchList from "./branch-list";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";

const text = (value: unknown) => (typeof value === "string" ? value : "");
const MAX_TEXT = 120;

/**
 * The customers the API offers for quoting. "mine" and "delegated" are short (the
 * seller's own portfolio, the delegated sellers' customers), so they list on
 * focus; "all" is the whole base and waits for two characters like the other
 * pickers. «Asignar cliente» uses the same search.
 */
export function customerPicker(scope: CustomerScope): BasePickerConfig {
  const short = scope !== "all";
  return {
    label: "Cliente",
    placeholder: short ? "Elige o escribe nombre, NIT o grupo" : "Nombre, NIT o grupo empresarial",
    endpoint: `${QUOTATIONS_BASE}/customers`,
    query: { scope },
    minChars: short ? 0 : 2,
    emptyText:
      scope === "delegated"
        ? "Ninguno de los clientes delegados coincide. Prueba con el NIT."
        : scope === "mine"
          ? "Ninguno de los clientes de tu cartera coincide. Prueba con el NIT o regístralo como cliente temporal."
          : "Sin coincidencias. Prueba con el NIT, o regístralo como cliente temporal si aún no existe en SIESA.",
    toOption: (row) => {
      const channel = text(row.channel);
      const seller = text(row.salesperson_name);
      // The search also finds by business group, so the group says why a row came up.
      const group = text(row.business_group);
      const inactive = row.is_active === false ? " · inactivo" : "";
      return {
        value: text(row.nit),
        label: text(row.name) || text(row.nit),
        hint: [`NIT ${text(row.nit)}`, group && `Grupo ${group}`, channel, seller].filter(Boolean).join(" · ") + inactive,
        // A customer with several active branches can be quoted for one of them.
        data: { active_branch_count: typeof row.active_branch_count === "number" ? row.active_branch_count : 0 },
      };
    },
  };
}

/**
 * The business groups with at least one customer in the portfolio (BI and leaders: every group
 * with `scope=all`). A group is quoted as one: sales of all its customers, the list, channel
 * and center most of its branches have.
 */
function groupPicker(scope: CustomerScope): BasePickerConfig {
  const short = scope !== "all";
  return {
    label: "Grupo empresarial",
    placeholder: short ? "Elige o escribe el nombre del grupo" : "Nombre del grupo empresarial",
    endpoint: `${QUOTATIONS_BASE}/business-groups`,
    query: { scope },
    minChars: short ? 0 : 2,
    emptyText:
      scope === "delegated"
        ? "Ningún grupo de los clientes delegados coincide."
        : scope === "mine"
          ? "Ningún grupo de tu cartera coincide."
          : "Ningún grupo empresarial coincide.",
    toOption: (row) => {
      const customers = typeof row.customers === "number" ? row.customers : null;
      const branches = typeof row.branches === "number" ? row.branches : null;
      return {
        value: text(row.name),
        label: text(row.name),
        hint: [
          customers !== null && `${customers} ${customers === 1 ? "cliente" : "clientes"}`,
          branches !== null && `${branches} ${branches === 1 ? "sucursal" : "sucursales"}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    },
  };
}

/** Who the quotation is for: one customer or a whole business group. */
type Target = "customer" | "group";

const WINDOW_HINT: Record<WindowMonths, string> = {
  6: "Precios más recientes; deja fuera lo que no se vende hace medio año.",
  12: "Incluye referencias de temporada o de rotación lenta.",
};

/** Whose customers to search, or a customer SIESA does not have yet. */
type Mode = CustomerScope | "temporary";

/**
 * New quotation, as a compact modal over the list: one row picks all
 * customers, the seller's own, or (at the far right) a temporary one that
 * SIESA does not have yet. A SIESA customer is built from the sales window,
 * or starts empty for the advisor to add references. The validity is set
 * while confirming. Building from SIESA reads the DWH, so while it runs the
 * dialog cannot be dismissed: closing it would leave a request running that
 * later navigates away on its own. When the NIT's branches have different
 * lists or channels (API #169, 422 `elige_sucursal`), the branch selector
 * opens with the ones the API names and the NIT cannot be quoted whole.
 */
export default function NewQuotationDialog({
  basePath,
  open,
  onOpenChange,
}: {
  basePath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateQuotation();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && create.isPending) return;
        onOpenChange(next);
      }}
      isForm
      // Wide from the start, so choosing a branch never narrows the customer or cuts names.
      wide
      // On a short screen only the form scrolls; the title and the buttons stay in view.
      pinned
      title="Nueva cotización"
    >
      {open && <NewQuotationForm basePath={basePath} create={create} onCancel={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function NewQuotationForm({
  basePath,
  create,
  onCancel,
}: {
  basePath: string;
  create: ReturnType<typeof useCreateQuotation>;
  onCancel: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const permissions = useQuotationPermissions();
  const sellerLinked = permissions.data?.seller_linked === true;
  const salesScope = permissions.data?.sales_scope ?? "none";
  // The salespeople someone covers as a supernumerary or a replacement; their customers are a chip of their own.
  const delegated = permissions.data?.delegated_sellers ?? [];
  const hasDelegated = delegated.length > 0;
  // Without a portfolio there is no SIESA customer to list, but a temporary one can still be quoted.
  const portfolio = salesScope !== "none" || hasDelegated;
  // Only whoever sees every customer chooses between all and their own; the rest get their portfolio.
  const canChoose = salesScope === "all";
  // A seller or a coordinator has customers of their own; a delegate who is neither only has the delegated ones.
  const ownPortfolio = sellerLinked || salesScope === "team";
  const [modeChoice, setModeChoice] = useState<Mode | null>(null);
  const [customer, setCustomer] = useState<AutocompleteOption | null>(null);
  const [target, setTarget] = useState<Target>("customer");
  const [windowMonths, setWindowMonths] = useState<WindowMonths>(6);
  const [empty, setEmpty] = useState(false);
  const [seedKind, setSeedKind] = useState<SeedKind>("none");
  // Each kind keeps its own choice while switching between them; only the one on screen is sent.
  const [seedSuppliers, setSeedSuppliers] = useState<SeedSupplier[]>([]);
  const [seedCategory, setSeedCategory] = useState("");
  const [temp, setTemp] = useState({ name: "", legalName: "", tradeName: "", nit: "" });
  const [center, setCenter] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"name" | "legalName" | "center", string>>>({});
  const [error, setError] = useState<string | null>(null);

  // Without a linked seller "mis clientes" is always empty, so it starts on everyone, or on the delegated customers.
  const defaultMode: Mode = !portfolio
    ? "temporary"
    : canChoose && !sellerLinked
      ? "all"
      : !ownPortfolio && hasDelegated
        ? "delegated"
        : "mine";
  const mode: Mode = !portfolio ? "temporary" : (modeChoice ?? defaultMode);
  const kind = mode === "temporary" ? "temporary" : "existing";
  const scope: CustomerScope = mode === "all" && canChoose ? "all" : mode === "delegated" && hasDelegated ? "delegated" : "mine";

  // «Cotización por sucursal»: only a SIESA customer (not a group) with more than one active branch.
  const [branch, setBranch] = useState("");
  // API #169: the NIT's branches that count have different lists or channels, so one has to be
  // chosen. The API names them; the selector shows only those, and the whole NIT is not offered.
  const [mustChoose, setMustChoose] = useState<{ branches: string[]; detail: string } | null>(null);
  const activeBranches = Number(customer?.data?.active_branch_count ?? 0);
  const byBranch = kind === "existing" && target === "customer" && customer !== null && (activeBranches > 1 || mustChoose !== null);
  const branches = useQuotationCustomerBranches(byBranch ? customer.value : null);
  const offered = mustChoose ? (branches.data ?? []).filter((item) => mustChoose.branches.includes(item.branch_id)) : (branches.data ?? []);
  // Should the two lists not meet (the API's branches outside the selector), all of them, rather than none.
  const branchOptions = mustChoose && offered.length === 0 ? (branches.data ?? []) : offered;

  const chooseCustomer = (next: AutocompleteOption | null) => {
    setCustomer(next);
    setBranch("");
    setMustChoose(null);
  };

  const chooseMode = (next: Mode) => {
    setModeChoice(next);
    chooseCustomer(null);
    setError(null);
  };
  const noPortfolio = "Aún no tienes cartera asignada: pide a TI que te vincule con tu código de vendedor.";

  const done = {
    onSuccess: (quotation: Quotation) => {
      if (seedKind === "supplier") {
        const brought = new Set(quotation.lines.map((line) => line.supplier_code));
        const nothing = seedSuppliers.filter((supplier) => !brought.has(supplier.code)).map((supplier) => supplier.name);
        if (nothing.length > 0) toast.warning(`Sin productos con existencia: ${someNames(nothing)}`, { duration: 12_000 });
      }
      router.push(`${basePath}/${quotation.id}`);
    },
    onError: (failure: Error) => {
      const choices = choiceFrom(failure, "elige_sucursal");
      if (choices) {
        // Not an error to fix by hand: the branch selector opens with the ones to choose from.
        setMustChoose({ branches: choices, detail: errorMessage(failure) });
        setBranch("");
        return;
      }
      setError(errorMessage(failure));
    },
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const seedMissing = seedKind === "supplier" ? seedSuppliers.length === 0 : seedKind === "category" && seedCategory === "";
    const seedMissingText = seedKind === "supplier" ? "Elige al menos un proveedor para empezar." : "Elige la categoría con la que empieza.";
    const seed: QuotationSeed | null =
      seedKind === "supplier"
        ? { kind: "suppliers", codes: seedSuppliers.map((supplier) => supplier.code) }
        : seedKind === "category"
          ? { kind: "category", name: seedCategory }
          : null;
    if (kind === "existing") {
      if (!customer) {
        setError(target === "group" ? "Elige el grupo empresarial que vas a cotizar." : "Elige el cliente que vas a cotizar.");
        return;
      }
      if (target === "customer" && mustChoose && !branch) {
        setError("Elige la sucursal que vas a cotizar.");
        return;
      }
      if (seedMissing) {
        setError(seedMissingText);
        return;
      }
      create.mutate(
        target === "group"
          ? { kind: "group", businessGroup: customer.value, windowMonths, empty, seed }
          : { kind: "existing", customerNit: customer.value, branchId: byBranch && branch ? branch : null, windowMonths, empty, seed },
        done
      );
      return;
    }
    const found: typeof errors = {};
    if (temp.name.trim() === "") found.name = "Escribe el nombre del cliente.";
    if (temp.legalName.trim() === "") found.legalName = "Escribe la razón social.";
    if (center === "") found.center = "Elige el C.O. desde el que se cotiza.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (seedMissing) {
      setError(seedMissingText);
      return;
    }
    create.mutate(
      {
        kind: "temporary",
        seed,
        temporary_customer: {
          name: temp.name.trim(),
          legal_name: temp.legalName.trim(),
          trade_name: temp.tradeName.trim() || null,
          nit: temp.nit.trim() || null,
        },
        billing_center_code: center,
      },
      done
    );
  };

  const setField = (key: keyof typeof temp, value: string) => {
    setTemp((current) => ({ ...current, [key]: value }));
    if (key === "name" || key === "legalName") setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const startWith = {
    kind: seedKind,
    suppliers: seedSuppliers,
    category: seedCategory,
    onKindChange: (next: SeedKind) => {
      setSeedKind(next);
      setError(null);
    },
    onSuppliersChange: (next: SeedSupplier[]) => {
      setSeedSuppliers(next);
      setError(null);
    },
    onCategoryChange: (next: string) => {
      setSeedCategory(next);
      setError(null);
    },
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <DialogBody>
      {/* min-w-0: a fieldset defaults to min-content width, which defeats the chip's truncation. */}
      <fieldset disabled={create.isPending} className="min-w-0 space-y-4">
        {/* The temporary customer sits at the far right: it is the exception, not the usual path. */}
        <div role="group" aria-label="Cliente a cotizar" className="flex flex-wrap items-center gap-2">
          {canChoose && (
            <ToggleChip active={mode === "all"} onClick={() => chooseMode("all")}>
              Todos los clientes
            </ToggleChip>
          )}
          <ToggleChip
            active={mode === "mine"}
            onClick={() => chooseMode("mine")}
            disabled={!portfolio || (!ownPortfolio && (canChoose || hasDelegated))}
            title={
              !portfolio
                ? noPortfolio
                : !ownPortfolio && canChoose
                  ? "No estás vinculado como vendedor: busca en «Todos los clientes»."
                  : !ownPortfolio && hasDelegated
                    ? "No estás vinculado como vendedor: busca en «Clientes delegados»."
                    : salesScope === "team"
                      ? "Los clientes de los vendedores de tu equipo."
                      : permissions.data?.seller
                        ? `La cartera de ${permissions.data.seller.name} (${permissions.data.seller.code}).`
                        : undefined
            }
          >
            {salesScope === "team" ? "Clientes de mi equipo" : "Mis clientes"}
          </ToggleChip>
          {hasDelegated && (
            <ToggleChip active={mode === "delegated"} onClick={() => chooseMode("delegated")} title={delegatedSellersText(delegated)}>
              Clientes delegados
            </ToggleChip>
          )}
          <span className="ml-auto">
            <ToggleChip active={mode === "temporary"} onClick={() => chooseMode("temporary")}>
              Cliente temporal (nuevo)
            </ToggleChip>
          </span>
        </div>
        {mode === "delegated" && <p className="-mt-2 text-[13px] text-text-secondary">{delegatedSellersText(delegated)}</p>}

        {kind === "existing" ? (
          <>
            <div role="group" aria-label="Cotizar a" className="inline-flex rounded-md border border-border-control p-0.5">
              {(
                [
                  ["customer", "Cliente"],
                  ["group", "Grupo empresarial"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={target === value}
                  onClick={() => {
                    setTarget(value);
                    chooseCustomer(null);
                    setError(null);
                  }}
                  className={cn(
                    "min-h-8 rounded-sm px-3 text-sm font-medium transition-colors duration-150 max-md:min-h-11",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    target === value ? "bg-primary text-text-on-primary" : "text-text-secondary hover:bg-canvas-subtle hover:text-text-primary"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <BasePicker
              key={`${target}-${scope}`}
              config={target === "group" ? groupPicker(scope) : customerPicker(scope)}
              selected={customer}
              onSelect={(option) => {
                chooseCustomer(option);
                setError(null);
              }}
              onClear={() => chooseCustomer(null)}
            />
            {/*
              The branches get their own full-width row under the customer: names, cities and
              sellers wrap instead of being cut, and only the list scrolls when there are many.
            */}
            {byBranch && (
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor={`${id}-branch`} className="text-[13px] font-medium">
                    Cotización por sucursal
                  </label>
                  <Badge tone={mustChoose ? "warning" : "info"} className="py-0 text-xs tabular-nums">
                    {mustChoose ? `Elige 1 de ${mustChoose.branches.length}` : `${activeBranches} sucursales`}
                  </Badge>
                </div>
                <BranchList
                  id={`${id}-branch`}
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
              </div>
            )}
            {byBranch && (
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
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div role="radiogroup" aria-label="Ventana de ventas" className="flex items-center gap-2">
                <span className="text-[13px] font-medium" aria-hidden="true">Ventas de los</span>
                {WINDOW_OPTIONS.map((months) => (
                  <label
                    key={months}
                    title={WINDOW_HINT[months]}
                    className={cn(
                      "inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm max-md:min-h-11",
                      "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                      "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50",
                      windowMonths === months ? "border-primary bg-primary-subtle font-medium" : "border-border-control hover:bg-canvas-subtle"
                    )}
                  >
                    <input
                      type="radio"
                      name="window"
                      value={months}
                      checked={windowMonths === months}
                      onChange={() => setWindowMonths(months)}
                      disabled={empty}
                      className="size-4 accent-[var(--primary)]"
                    />
                    {months} meses
                  </label>
                ))}
              </div>
              <label
                className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm max-md:min-h-11"
                title="Sin el histórico de ventas: agregas las referencias a cotizar."
              >
                <input
                  type="checkbox"
                  checked={empty}
                  onChange={(event) => setEmpty(event.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
                {seedKind === "none" ? "Empezar vacía" : "Sin el histórico"}
              </label>
            </div>

            <StartWith id={`${id}-seed`} withHistory={!empty} {...startWith} />
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombre" htmlFor={`${id}-name`} error={errors.name}>
                <Input
                  id={`${id}-name`}
                  value={temp.name}
                  maxLength={MAX_TEXT}
                  onChange={(event) => setField("name", event.target.value)}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? `${id}-name-error` : undefined}
                  className="max-md:h-11"
                />
              </Field>
              <Field label="Razón social" htmlFor={`${id}-legal`} error={errors.legalName}>
                <Input
                  id={`${id}-legal`}
                  value={temp.legalName}
                  maxLength={MAX_TEXT}
                  onChange={(event) => setField("legalName", event.target.value)}
                  aria-invalid={errors.legalName ? true : undefined}
                  aria-describedby={errors.legalName ? `${id}-legal-error` : undefined}
                  className="max-md:h-11"
                />
              </Field>
              <Field label="Nombre comercial" htmlFor={`${id}-trade`} optional>
                <Input id={`${id}-trade`} value={temp.tradeName} maxLength={MAX_TEXT} onChange={(event) => setField("tradeName", event.target.value)} className="max-md:h-11" />
              </Field>
              <Field label="NIT" htmlFor={`${id}-nit`} optional>
                <Input
                  id={`${id}-nit`}
                  value={temp.nit}
                  maxLength={20}
                  inputMode="numeric"
                  onChange={(event) => setField("nit", event.target.value)}
                  className="font-mono max-md:h-11"
                />
              </Field>
            </div>
            <Field label="Centro de operación" htmlFor={`${id}-center`} error={errors.center}>
              <BillingCenterSelect
                id={`${id}-center`}
                value={center}
                onChange={(code) => {
                  setCenter(code);
                  setErrors((current) => ({ ...current, center: undefined }));
                }}
                invalid={Boolean(errors.center)}
              />
            </Field>
            <StartWith id={`${id}-seed`} withHistory={false} temporary {...startWith} />
          </>
        )}
      </fieldset>

      <DialogError message={error} />
      </DialogBody>
      <DialogPinnedFooter>
        <Button variant="outline" onClick={onCancel} disabled={create.isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={create.isPending} className="max-md:h-11">
          {create.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Calculator aria-hidden="true" />}
          <span aria-live="polite">
            {create.isPending
              ? "Creando…"
              : (kind === "existing" && !empty) || seedKind !== "none"
                ? "Armar cotización"
                : "Crear cotización"}
          </span>
        </Button>
      </DialogPinnedFooter>
    </form>
  );
}

type SeedKind = "none" | "supplier" | "category";

const SEED_KINDS: [SeedKind, string][] = [
  ["none", "Ninguno"],
  ["supplier", "Proveedores"],
  ["category", "Categoría"],
];

interface SeedSupplier {
  code: string;
  /** Its name, or the code when the master has none. */
  name: string;
}

/** Chips on screen before «Ver todos»: about three rows, so the form does not outgrow a small screen. */
const CHIPS_SHOWN = 6;
const NAMES_SHOWN = 6;

/** «A, B y 3 más»: a notice names a few, not fifty. */
function someNames(names: string[]): string {
  if (names.length <= NAMES_SHOWN) return names.join(", ");
  return `${names.slice(0, NAMES_SHOWN).join(", ")} y ${names.length - NAMES_SHOWN} más`;
}

/**
 * «Empezar con» (API #229): every active product of some suppliers (API #241) or one category
 * with stock in the customer's warehouses comes in, never services. Not a restriction: products
 * are added or removed afterwards as usual. The options are the products master's own. Suppliers
 * are picked one after another in the same field, and each one leaves it as a chip.
 */
function StartWith({
  id,
  kind,
  suppliers,
  category,
  withHistory,
  temporary = false,
  onKindChange,
  onSuppliersChange,
  onCategoryChange,
}: {
  id: string;
  kind: SeedKind;
  suppliers: SeedSupplier[];
  category: string;
  withHistory: boolean;
  /** A customer SIESA does not have: the stock is the chosen center's, and there is no history. */
  temporary?: boolean;
  onKindChange: (kind: SeedKind) => void;
  onSuppliersChange: (suppliers: SeedSupplier[]) => void;
  onCategoryChange: (category: string) => void;
}) {
  const options = useProductFilterOptions(kind !== "none");
  const picked = new Set(suppliers.map((supplier) => supplier.code));
  const full = suppliers.length >= MAX_SEED_SUPPLIERS;
  const supplierChoices = (options.data?.suppliers ?? [])
    .filter((supplier) => !picked.has(supplier.code))
    .map((supplier) => ({ value: supplier.code, label: supplier.name ? `${supplier.name} · ${supplier.code}` : supplier.code }));
  const addSupplier = (code: string) => {
    const supplier = options.data?.suppliers.find((item) => item.code === code);
    if (!supplier || picked.has(code) || full) return;
    onSuppliersChange([...suppliers, { code, name: supplier.name ?? code }]);
  };

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium" id={`${id}-label`}>Empezar con</span>
        <div role="group" aria-labelledby={`${id}-label`} className="inline-flex rounded-md border border-border-control p-0.5">
          {SEED_KINDS.map(([option, label]) => (
            <button
              key={option}
              type="button"
              aria-pressed={kind === option}
              onClick={() => onKindChange(option)}
              className={cn(
                "min-h-8 rounded-sm px-3 text-sm font-medium transition-colors duration-150 max-md:min-h-11",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                kind === option ? "bg-primary text-text-on-primary" : "text-text-secondary hover:bg-canvas-subtle hover:text-text-primary"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {kind !== "none" && (
        <>
          {options.isPending ? (
            <div className="h-9 animate-pulse rounded-md bg-canvas-subtle max-md:h-11" aria-busy="true" aria-label="Cargando opciones" />
          ) : options.isError ? (
            <p className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">{errorMessage(options.error)}</p>
          ) : kind === "supplier" ? (
            <>
              <SearchableDropdown
                key="suppliers"
                id={id}
                // Always empty: a pick goes to the chips and leaves the field ready for the next one.
                value=""
                options={supplierChoices}
                onValueChange={addSupplier}
                placeholder={
                  full ? `Máximo ${MAX_SEED_SUPPLIERS} proveedores` : suppliers.length > 0 ? "Agregar otro proveedor" : "Nombre o código del proveedor"
                }
                emptyMessage="Ningún proveedor coincide."
                clearLabel="Borrar la búsqueda"
                disabled={full}
                describedBy={`${id}-hint`}
              />
              <SupplierChips suppliers={suppliers} onChange={onSuppliersChange} />
            </>
          ) : (
            <SearchableDropdown
              key="category"
              id={id}
              value={category}
              options={(options.data?.categories ?? []).map((item) => ({ value: item, label: item }))}
              onValueChange={onCategoryChange}
              placeholder="Nombre de la categoría"
              emptyMessage="Ninguna categoría coincide."
              clearLabel="Quitar la categoría"
              describedBy={`${id}-hint`}
            />
          )}
          <p id={`${id}-hint`} className="text-[13px] text-text-secondary">
            {temporary
              ? "Entran sus productos activos con existencia en las bodegas del C.O. elegido."
              : `Entran sus productos activos con existencia en las bodegas del cliente${
                  withHistory ? ", además del histórico de ventas" : ", sin el histórico de ventas"
                }.`}{" "}
            Después puedes agregar o quitar productos.
          </p>
        </>
      )}
    </div>
  );
}

/** The chosen suppliers, the last one first so a pick is seen going in; the rest wait behind a count. */
function SupplierChips({ suppliers, onChange }: { suppliers: SeedSupplier[]; onChange: (suppliers: SeedSupplier[]) => void }) {
  const [all, setAll] = useState(false);
  if (suppliers.length === 0) return null;
  const newest = [...suppliers].reverse();
  const shown = all ? newest : newest.slice(0, CHIPS_SHOWN);
  const link =
    "rounded-sm text-[13px] font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11";
  return (
    <div className="space-y-1.5">
      <ul aria-label="Proveedores elegidos" className="flex flex-wrap gap-1.5">
        {shown.map((supplier) => (
          <li key={supplier.code} className="inline-flex max-w-full items-center rounded-md border border-border-control pl-2.5 text-[13px]">
            <span className="max-w-56 truncate" title={`${supplier.name} · ${supplier.code}`}>
              {supplier.name}
            </span>
            <button
              type="button"
              onClick={() => onChange(suppliers.filter((item) => item.code !== supplier.code))}
              aria-label={`Quitar a ${supplier.name}`}
              className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-md:size-11"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-3 text-[13px] text-text-secondary">
        <span className="tabular-nums" aria-live="polite">
          {suppliers.length} {suppliers.length === 1 ? "proveedor elegido" : "proveedores elegidos"}
        </span>
        {suppliers.length > CHIPS_SHOWN && (
          <button type="button" className={cn(link, "text-text-primary")} aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "Ver menos" : "Ver todos"}
          </button>
        )}
        {suppliers.length > 1 && (
          <button type="button" className={cn(link, "text-text-primary")} onClick={() => onChange([])}>
            Quitar todos
          </button>
        )}
      </div>
    </div>
  );
}
