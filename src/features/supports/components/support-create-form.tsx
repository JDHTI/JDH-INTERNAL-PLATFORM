"use client";

import { useMemo, useState } from "react";
import { CircleCheck, CloudOff, RefreshCw, TriangleAlert } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogFooter } from "@/shared/components/ui/dialog";
import { ApiError, errorMessage } from "@/shared/lib/api-client";

import { useCreateSupport, useFormSchema, useKindLabel, useProfile, useSupportCatalogs } from "../hooks/use-supports";
import { GUARANTEED_EXCEPTION_HELP, authorizedMargin, formatPct, supplierMinimumHint, supportValueText } from "../lib/format";
import {
  draftFromDefaults,
  fieldErrorsFrom,
  isEmptyValue,
  isFieldVisible,
  methodGatedFields,
  readDraft,
  withoutKey,
  type Draft,
} from "../lib/form-values";
import { guaranteedMinError, guaranteedValueError } from "../lib/guaranteed-margin";
import { draftGlobalItem, globalSupportsOf } from "../lib/global-supports";
import { overlapsOf } from "../lib/overlaps";
import {
  CATEGORY_METHOD,
  type GlobalSupportItem,
  type SupplierSupport,
  type SupportCatalogs,
  type SupportCreateBody,
  type SupportFormSchema,
  type SupportOverlap,
} from "../types/support.types";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import BasePicker, { SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import { useCustomerMasterBranches } from "@/shared/components/pickers/branch-select";
import DiscardDialog from "./discard-dialog";
import GlobalConfirmDialog from "./global-confirm-dialog";
import OverlapDialog from "./overlap-dialog";
import PromoCheck from "./promo-check";
import SchemaFields from "./schema-fields";
import SupportPreview from "./support-preview";

interface FormState {
  draft: Draft;
  /** Fields the person typed in: a profile never overwrites them. */
  touched: string[];
  /** Fields the current profile filled; switching supplier clears the ones still untouched. */
  fromProfile: string[];
}

const EMPTY: FormState = { draft: {}, touched: [], fromProfile: [] };

/** Who authorized the exception: said by the person every time, never filled from a profile. */
const AUTHORIZER_FIELD = "authorized_by";

/**
 * The only fields the form asks, in BI's order (the template's): everything
 * else the schema describes is left to the API's defaults or to editing.
 * Each field still shows only when the chosen type uses it.
 */
const CREATE_FIELDS: { name: string; section: "Apoyo" | "Alcance"; label?: string }[] = [
  { name: "kind", section: "Apoyo" },
  { name: "calc_method", section: "Apoyo" },
  // In «% Margen Garantizado» the value is the guaranteed optimal margin (API #187): the API keeps
  // `target_margin_pct` equal to it, so it is no longer asked apart.
  { name: "supplier_value", section: "Apoyo" },
  // Only «% Margen Garantizado» shows it: the supplier's minimum, optional, 0 or negative too.
  { name: "supplier_min_margin_pct", section: "Apoyo" },
  { name: "value_unit", section: "Apoyo" },
  { name: "supported_margin_pct", section: "Apoyo" },
  { name: "valid_from", section: "Apoyo" },
  { name: "valid_to", section: "Apoyo" },
  // Only the JDH exceptions show it (the schema gates it by type, API #245).
  { name: AUTHORIZER_FIELD, section: "Apoyo", label: "Quién autoriza" },
  { name: "customer_nit", section: "Alcance", label: "NIT y cliente" },
  { name: "customer_branch_id", section: "Alcance", label: "Sucursal" },
  { name: "customer_group", section: "Alcance" },
  { name: "product_sku", section: "Alcance" },
  { name: "supplier_sku", section: "Alcance" },
  // Only the margin exception by category shows it (the schema gates it by type).
  { name: "product_category", section: "Alcance", label: "Categoría" },
  { name: "regionals", section: "Alcance" },
  { name: "business_units", section: "Alcance" },
  { name: "channels", section: "Alcance" },
  { name: "warehouse", section: "Alcance" },
];

/** The value goes per unit or per box; the box is turned into units with the product master's UM Emp. factor. */
const VALUE_UNITS = ["unidad", "caja"];

/**
 * The schema's help speaks about the bulk file (date formats, codes, what a
 * blank column means). Here only what helps to fill the field is said; the
 * type's own help still shows under «Tipo apoyo», and the value says % or $.
 */
const HELP: Record<string, string> = {
  value_unit: "La caja se lleva a unidad con el factor UM Emp. del maestro de productos.",
  supported_margin_pct: "Con él sale el precio apoyado mínimo: (costo − apoyo) / (1 − margen).",
  valid_to: "Vacía, sin fecha de fin.",
  [AUTHORIZER_FIELD]: "Vacío, la gestionó BI.",
  customer_nit: "Vacío, todos los clientes.",
  customer_branch_id:
    "Vacía, vale para todo el NIT. Con una sucursal vale solo para ella, y en sus cotizaciones reemplaza al apoyo del NIT y al del grupo.",
  customer_group: "Crea un apoyo por cada cliente activo del grupo.",
  product_sku: "Vacío, el SKU del proveedor lo identifica.",
  product_category: "Aplica a todos los productos de esta categoría del maestro de productos.",
};

/** The class and type of the margin exception by category: fixed, with no supplier (API #211). */
const CATEGORY_KIND = "excepcion_margen";

/** What the margin exception by category does not take: it is one NIT and a category, nothing else. */
const NOT_IN_CATEGORY = new Set([
  "kind",
  "calc_method",
  "supplier_value",
  "supplier_min_margin_pct",
  "value_unit",
  "customer_branch_id",
  "customer_group",
  "product_sku",
  "supplier_sku",
]);

/** In the margin exception by category the customer is required and the empty-NIT help does not apply. */
const CATEGORY_HELP: Record<string, string> = {
  customer_nit: "La excepción es para este cliente, en todas sus sucursales.",
  supported_margin_pct: "El margen mínimo de los productos de la categoría para este cliente. El óptimo sigue siendo el del apoyo o el de la lista.",
};

/**
 * New support, in a modal over the master. The supplier comes first: its
 * profile pre-fills the fields, and the type then decides which apply and
 * whether the value is typed as a percentage or in pesos.
 */
export default function SupportCreateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  // A new key per opening: closing and opening again starts an empty form.
  const [session, setSession] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const close = () => {
    setSession((value) => value + 1);
    setDirty(false);
    onClose();
  };
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) return;
          if (dirty) setConfirmClose(true);
          else close();
        }}
        title="Nuevo apoyo"
        description="A qué proveedor, cliente y referencia aplica, cuánto da y por cuánto tiempo."
        isForm
        wide
      >
        {open && <SupportCreateForm key={session} onClose={close} onDirtyChange={setDirty} />}
      </Dialog>
      <DiscardDialog
        open={confirmClose}
        onCancel={() => setConfirmClose(false)}
        onDiscard={() => {
          setConfirmClose(false);
          close();
        }}
      />
    </>
  );
}

function SupportCreateForm({
  onClose,
  onDirtyChange,
}: {
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const schemaQuery = useFormSchema();

  if (schemaQuery.isPending) {
    return <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el formulario" />;
  }
  if (schemaQuery.isError) {
    return (
      <StatePanel
        icon={CloudOff}
        tone="danger"
        title="No se pudo cargar el formulario de apoyos"
        action={
          <Button variant="outline" onClick={() => schemaQuery.refetch()}>
            <RefreshCw aria-hidden="true" /> Reintentar
          </Button>
        }
      >
        {errorMessage(schemaQuery.error)}
      </StatePanel>
    );
  }
  return <CreateForm schema={schemaQuery.data} onClose={onClose} onDirtyChange={onDirtyChange} />;
}

function CreateForm({
  schema,
  onClose,
  onDirtyChange,
}: {
  schema: SupportFormSchema;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const catalogs = useSupportCatalogs().data;
  const create = useCreateSupport();
  // The margin exception by category has no supplier: it is chosen above the supplier picker,
  // and its class and type are fixed.
  const offersCategory = Boolean(schema.methods[CATEGORY_METHOD]);
  const [byCategory, setByCategory] = useState(false);
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const profile = useProfile(supplier?.value ?? null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [appliedKey, setAppliedKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<SupplierSupport[] | null>(null);
  // A global support (no customer or no reference), held until the person confirms it (API #226).
  const [globalAsk, setGlobalAsk] = useState<{
    body: SupportCreateBody;
    byGroup: boolean;
    items: GlobalSupportItem[];
    error: string | null;
  } | null>(null);
  // A create the API refused for crossing live supports, kept to send again with the choice.
  const [crossing, setCrossing] = useState<{
    body: SupportCreateBody;
    byGroup: boolean;
    overlaps: SupportOverlap[];
    error: string | null;
  } | null>(null);

  // The profile is applied once per supplier (and per profile version) as it arrives. If it
  // cannot be read the form still opens, empty: the profile only saves typing.
  const supplierReady = supplier !== null && (profile.isSuccess || profile.isError);
  const profileReady = byCategory || supplierReady;
  const profileKey = supplierReady ? `${supplier.value}:${profile.data?.version ?? "sin perfil"}` : null;
  if (profileKey !== null && profileKey !== appliedKey) {
    setAppliedKey(profileKey);
    setForm((current) => {
      const draft = { ...current.draft };
      for (const name of current.fromProfile) if (!current.touched.includes(name)) delete draft[name];
      const defaults = draftFromDefaults(profile.data?.defaults ?? {}, schema.fields);
      const fromProfile = Object.keys(defaults).filter((name) => name !== AUTHORIZER_FIELD && !current.touched.includes(name));
      for (const name of fromProfile) draft[name] = defaults[name];
      return { ...current, draft, fromProfile };
    });
  }

  const gated = useMemo(() => methodGatedFields(schema), [schema]);
  const method = typeof form.draft.calc_method === "string" ? form.draft.calc_method : "";
  const kind = typeof form.draft.kind === "string" ? form.draft.kind : "";
  const rule = schema.methods[method];
  // With a supplier, the type by category is not offered: it goes without one, from its own choice.
  const methodsFor = (code: string) => methodsOfKind(catalogs, code)?.filter((item) => item !== CATEGORY_METHOD) ?? null;
  const hasGroup = !isEmptyValue(form.draft.customer_group);
  const hasCustomer = !isEmptyValue(form.draft.customer_nit);
  const branches = useCustomerMasterBranches(hasCustomer ? String(form.draft.customer_nit) : null);
  // The branch is asked only for a NIT with more than one; empty, the support holds for the whole NIT.
  const asksBranch = hasCustomer && (branches.data?.length ?? 0) > 1;
  // Only the template's fields, in its order. A business group and a customer exclude each
  // other: the group creates one support per customer, and a branch goes with a NIT only.
  const specs = CREATE_FIELDS.flatMap(({ name, section, label }) => {
    const spec = schema.fields.find((candidate) => candidate.name === name);
    if (!spec || !isFieldVisible(name, rule, gated)) return [];
    // An API that does not gate it would show it with every type.
    if (name === AUTHORIZER_FIELD && !gated.has(name)) return [];
    if (byCategory) {
      if (NOT_IN_CATEGORY.has(name)) return [];
      return [{ ...spec, group: section, label: label ?? spec.label, help: CATEGORY_HELP[name] ?? HELP[name] ?? "" }];
    }
    if (name === "product_category") return [];
    if (hasGroup && CUSTOMER_FIELDS.includes(name)) return [];
    if (name === "customer_branch_id" && !asksBranch) return [];
    if (hasCustomer && name === "customer_group") return [];
    // Beside the guaranteed margin and the supplier's minimum, the JDH exception says how it differs from both;
    // the supplier's minimum says what an empty one takes (the API's help speaks about the bulk file).
    const help =
      name === "supported_margin_pct" && method === "precio_neto"
        ? GUARANTEED_EXCEPTION_HELP
        : name === "supplier_min_margin_pct"
          ? supplierMinimumHint(catalogs?.supplier_minimum)
          : HELP[name];
    const shown = { ...spec, group: section, label: label ?? spec.label, help: help ?? "" };
    // Only the rules v2 classes are created, each with its own types.
    if (name === "kind" && catalogs?.active_kinds) return [{ ...shown, choices: catalogs.active_kinds }];
    if (name === "calc_method") return [{ ...shown, choices: methodsFor(kind) ?? spec.choices }];
    if (name === "value_unit") return [{ ...shown, choices: spec.choices.filter((code) => VALUE_UNITS.includes(code)) }];
    return [shown];
  });
  // `requires_on_create` is what only this form asks (the unit of the value); the bulk template does not.
  const required = new Set([...schema.required_always, ...(rule?.requires ?? []), ...(rule?.requires_on_create ?? [])]);
  // A margin exception (margen_minimo) keeps its margin in `min_margin_pct`: the API requires
  // it there and the quoter and the order validator read it there. The form asks it as the one
  // field BI knows, «Excepción margen mínimo autorizado JDH», and sends it where it belongs.
  const isException = method === "margen_minimo";
  if (isException) {
    required.delete("min_margin_pct");
    required.add("supported_margin_pct");
  }
  const isGuaranteed = method === "precio_neto";
  // Promotional warehouses (group 23): off unless ticked here or in the supplier's profile.
  const promo = form.draft.promo_warehouses === "true";
  const toBody = (values: Record<string, string | number | string[]>, supplierCode: string | null): SupportCreateBody => {
    // The margin exception by category goes without a supplier (the API answers 422 with one).
    const body: SupportCreateBody = supplierCode
      ? { ...(values as SupportCreateBody), supplier_code: supplierCode }
      : { ...(values as SupportCreateBody), kind: CATEGORY_KIND, calc_method: CATEGORY_METHOD };
    if (promo) body.promo_warehouses = true;
    if (isException && body.supported_margin_pct !== undefined) {
      body.min_margin_pct = body.supported_margin_pct;
      delete body.supported_margin_pct;
    }
    return body;
  };

  // What the preview needs to price it: supplier, a reference, class, type and the value.
  const typed = readDraft(specs, form.draft, rule);
  const missing = [
    !supplier && "el proveedor",
    !typed.values.product_sku && !typed.values.supplier_sku && "la referencia (SKU JDH o SKU proveedor)",
    (!kind || !method) && "la clase y el tipo",
    rule && rule.value_kind !== "none" && typed.values.supplier_value === undefined && "el valor",
    isException && typed.values.supported_margin_pct === undefined && "el margen mínimo autorizado",
  ].filter((part): part is string => Boolean(part));
  // The preview prices one reference; the exception by category has none, so it has no preview.
  const previewBody: SupportCreateBody | null =
    supplier && !byCategory && missing.length === 0 && Object.keys(typed.errors).length === 0 ? toBody(typed.values, supplier.value) : null;
  const missingText =
    Object.keys(typed.errors).length > 0
      ? "Corrige los números marcados para ver las cifras."
      : missing.length > 0
        ? `Para ver las cifras falta ${missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} y ${missing[missing.length - 1]}`}.`
        : null;

  const setValue = (name: string, value: string | string[]) => {
    onDirtyChange(true);
    setForm((current) => {
      const draft = { ...current.draft, [name]: value };
      // A branch belongs to the NIT it was picked for.
      if (name === "customer_nit") delete draft.customer_branch_id;
      // A type the new class does not admit is dropped, so it never reaches the API as a 422.
      const allowed = name === "kind" && typeof value === "string" ? methodsFor(value) : null;
      if (allowed && typeof draft.calc_method === "string" && draft.calc_method && !allowed.includes(draft.calc_method)) {
        delete draft.calc_method;
      }
      return {
        ...current,
        draft,
        touched: current.touched.includes(name) ? current.touched : [...current.touched, name],
      };
    });
    setErrors((current) => withoutKey(current, name));
  };

  const send = (body: SupportCreateBody, byGroup: boolean) => {
    create.mutate(
      { body, byGroup },
      {
        onSuccess: (supports) => {
          setCrossing(null);
          setGlobalAsk(null);
          setCreated(supports);
          onDirtyChange(false);
        },
        onError: (failure) => {
          // The API found it global though the form did not: the same confirmation, in its words.
          const globals = globalSupportsOf(failure);
          if (globals) {
            setCrossing(null);
            setGlobalAsk({ body, byGroup, items: globals, error: globalAsk ? errorMessage(failure) : null });
            return;
          }
          setGlobalAsk(null);
          const overlaps = overlapsOf(failure);
          if (overlaps) {
            setCrossing({ body, byGroup, overlaps, error: crossing ? errorMessage(failure) : null });
            return;
          }
          setCrossing(null);
          const byField = fieldErrorsFrom(failure);
          // The exception's margin is typed in the «Excepción…» field: its error goes there.
          if (byField.min_margin_pct && !byField.supported_margin_pct) byField.supported_margin_pct = byField.min_margin_pct;
          setErrors(byField);
          if (failure instanceof ApiError && failure.status === 403) {
            setFormError("Tu usuario puede consultar los apoyos, pero no crearlos.");
          } else {
            // A field the form does not show cannot be marked: then the API's own words are the message.
            const allShown = Object.keys(byField).every((name) => specs.some((spec) => spec.name === name));
            setFormError(
              Object.keys(byField).length > 0 && allShown ? "El API rechazó algunos datos: revisa los campos marcados." : errorMessage(failure)
            );
          }
        },
      }
    );
  };

  /** Switches between a supplier's support and the exception by category; each starts empty. */
  const chooseCategory = (next: boolean) => {
    if (next === byCategory) return;
    setByCategory(next);
    setSupplier(null);
    setAppliedKey(null);
    setForm(next ? { draft: { kind: CATEGORY_KIND, calc_method: CATEGORY_METHOD }, touched: [], fromProfile: [] } : EMPTY);
    setErrors({});
    setFormError(null);
  };

  const restart = () => {
    setByCategory(false);
    setForm(EMPTY);
    setAppliedKey(null);
    setErrors({});
    setFormError(null);
    setCreated(null);
    setCrossing(null);
    setGlobalAsk(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!supplier && !byCategory) return;
    const { values, errors: found } = readDraft(specs, form.draft, rule);
    for (const name of required) {
      if (isEmptyValue(form.draft[name]) && specs.some((spec) => spec.name === name)) {
        found[name] = schema.fields.find((spec) => spec.name === name)?.type === "choice" ? "Elige una opción." : "Este dato es obligatorio para el método elegido.";
      }
    }
    if (typeof values.valid_from === "string" && typeof values.valid_to === "string" && values.valid_to < values.valid_from) {
      found.valid_to = "La fecha fin no puede ser anterior a la fecha de inicio.";
    }
    if (isGuaranteed) {
      const supplierMin = guaranteedMinError(values.supplier_min_margin_pct, values.supplier_value);
      if (supplierMin && !found.supplier_min_margin_pct) found.supplier_min_margin_pct = supplierMin;
      const value = guaranteedValueError(values.supplier_value, values.supplier_min_margin_pct, catalogs?.supplier_minimum);
      if (value && !found.supplier_value) found.supplier_value = value;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError(`Revisa ${Object.keys(found).length === 1 ? "el campo marcado" : `los ${Object.keys(found).length} campos marcados`}.`);
      return;
    }
    const byGroup = !byCategory && typeof values.customer_group === "string" && !values.customer_nit;
    const body = toBody(values, byCategory ? null : (supplier?.value ?? null));
    // No customer or no reference: asked before anything is sent.
    const global = draftGlobalItem(body);
    if (global) {
      setGlobalAsk({ body, byGroup, items: [global], error: null });
      return;
    }
    send(body, byGroup);
  };

  if (created) {
    return <Created supports={created} supplierName={supplier?.label ?? ""} onAnother={restart} onClose={onClose} />;
  }

  // Only the profile values that landed in a field the form shows count as pre-filled.
  const filled = form.fromProfile.filter((name) => specs.some((spec) => spec.name === name)).length;

  return (
    <>
    <form onSubmit={submit} noValidate className="space-y-6">
      {offersCategory && (
        <div role="group" aria-label="Qué se crea" className="flex flex-wrap gap-2">
          <ToggleChip active={!byCategory} onClick={() => chooseCategory(false)}>
            Apoyo de un proveedor
          </ToggleChip>
          <ToggleChip active={byCategory} onClick={() => chooseCategory(true)}>
            Margen mínimo por categoría
          </ToggleChip>
        </div>
      )}
      {byCategory ? (
        <p className="text-[13px] text-text-secondary">
          Excepción JDH para un cliente en todos los productos de una categoría. No lleva proveedor ni referencia: es el
          margen mínimo de esas líneas en el cotizador y el validador.
        </p>
      ) : (
        <div className="space-y-2">
          <BasePicker
            config={SUPPLIER_PICKER}
            selected={supplier}
            onSelect={(option) => {
              onDirtyChange(true);
              setSupplier(option);
            }}
            onClear={() => {
              setSupplier(null);
              setAppliedKey(null);
            }}
          />
          <ProfileNote supplier={supplier} isPending={profile.isFetching} isError={profile.isError} hasProfile={Boolean(profile.data)} filled={filled} />
        </div>
      )}

      {profileReady && (
        <>
          <SchemaFields
            specs={specs}
            draft={form.draft}
            onChange={setValue}
            errors={errors}
            rule={rule}
            required={required}
            catalogs={catalogs}
            after={{
              warehouse: (
                <PromoCheck checked={promo} onChange={(checked) => setValue("promo_warehouses", String(checked))} />
              ),
            }}
          />
          {!byCategory && <SupportPreview body={previewBody} missing={missingText} />}
        </>
      )}

      {formError && (
        <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">
          {formError}
        </p>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!profileReady || create.isPending}>
          {create.isPending ? "Creando" : hasGroup ? "Crear un apoyo por cliente del grupo" : "Crear apoyo"}
        </Button>
      </DialogFooter>
    </form>
    <OverlapDialog
      overlaps={crossing?.overlaps ?? null}
      pending={create.isPending}
      error={crossing?.error ?? null}
      onCancel={() => setCrossing(null)}
      onResolve={(choice) => crossing && send({ ...crossing.body, ...choice }, crossing.byGroup)}
    />
    <GlobalConfirmDialog
      items={globalAsk?.items ?? null}
      mode="crear"
      pending={create.isPending}
      error={globalAsk?.error ?? null}
      onCancel={() => setGlobalAsk(null)}
      onConfirm={() => globalAsk && send({ ...globalAsk.body, confirm_global: true }, globalAsk.byGroup)}
    />
    </>
  );
}

/** Customer fields a business group replaces. */
const CUSTOMER_FIELDS = ["customer_nit", "customer_branch_id"];

/** The types a class admits; null when the API does not say (older builds), so nothing is narrowed. */
function methodsOfKind(catalogs: SupportCatalogs | undefined, kind: string): string[] | null {
  const byKind = catalogs?.methods_by_kind;
  if (!byKind) return null;
  if (kind) return byKind[kind] ?? null;
  // Before a class is chosen, every type some active class admits.
  return [...new Set((catalogs.active_kinds ?? Object.keys(byKind)).flatMap((code) => byKind[code] ?? []))];
}

function ProfileNote({
  supplier,
  isPending,
  isError,
  hasProfile,
  filled,
}: {
  supplier: AutocompleteOption | null;
  isPending: boolean;
  isError: boolean;
  hasProfile: boolean;
  filled: number;
}) {
  // The profiles are no longer edited from the master; the ones already saved still prefill.
  let text: React.ReactNode;
  if (!supplier) text = "Elige el proveedor para empezar.";
  else if (isPending) text = "Buscando los valores habituales del proveedor.";
  else if (isError || !hasProfile || filled === 0) text = "El formulario empieza vacío.";
  else text = `Se prellenaron ${filled === 1 ? "1 campo" : `${filled} campos`} con los valores habituales del proveedor.`;
  return (
    <p className="text-[13px] text-text-secondary" aria-live="polite">
      {text}
    </p>
  );
}

function Created({
  supports,
  supplierName,
  onAnother,
  onClose,
}: {
  /** One, or one per customer of a business group. */
  supports: SupplierSupport[];
  supplierName: string;
  onAnother: () => void;
  onClose: () => void;
}) {
  const kindLabel = useKindLabel();
  const support = supports[0];
  const conflicts = supports.some((item) => item.has_conflicts);
  const many = supports.length > 1;
  if (!support) {
    // A group without active customers creates nothing; the API says so with a 422 first, but just in case.
    return (
      <StatePanel icon={TriangleAlert} title="No se creó ningún apoyo" action={<Button variant="outline" onClick={onAnother}>Volver al formulario</Button>}>
        El grupo no tiene clientes activos.
      </StatePanel>
    );
  }
  return (
    <StatePanel
      icon={conflicts ? TriangleAlert : CircleCheck}
      title={many ? `${supports.length} apoyos creados${conflicts ? ", con conflictos" : ""}` : conflicts ? "Apoyo creado, con conflictos" : "Apoyo creado"}
      action={
        <div className="flex flex-wrap gap-2">
          <Button onClick={onClose} className="max-sm:h-11">
            Volver al maestro
          </Button>
          <Button variant="outline" onClick={onAnother} className="max-sm:h-11">
            Crear otro apoyo
          </Button>
        </div>
      }
    >
      <p>
        {support.calc_method === CATEGORY_METHOD
          ? `Categoría ${support.product_category ?? ""} · ${support.customer_name ?? `NIT ${support.customer_nit ?? ""}`} · mínimo ${formatPct(authorizedMargin(support))}`
          : `${support.supplier_name ?? supplierName} · ${kindLabel(support.kind)} · ${supportValueText(support)}`}
      </p>
      {many && (
        <p className="mt-1">
          Uno por cada cliente activo del grupo {support.customer_group ?? support.business_group ?? ""}.
        </p>
      )}
      {conflicts && (
        <p className="mt-1">
          {many ? "Algunos tienen conflictos" : "Tiene conflictos"} con otros apoyos. Se guardó igual: revísalo en el
          maestro con el filtro Con conflictos.
        </p>
      )}
    </StatePanel>
  );
}
