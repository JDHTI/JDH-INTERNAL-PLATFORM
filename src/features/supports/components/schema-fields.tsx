"use client";

import { Fragment, useId, useState } from "react";

import { Autocomplete, type AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";

import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { cn } from "@/shared/lib/utils";

import { useProductFilterOptions } from "@/features/commercial-masters/hooks/use-commercial-masters";

import { useBusinessGroups, useCalcMethodLabel } from "../hooks/use-supports";
import { choiceLabel, toOptions } from "../lib/format";
import { isPercentField, type Draft } from "../lib/form-values";
import type { CalcMethodRule, FormFieldSpec, SupportCatalogs } from "../types/support.types";
import BasePicker, { CUSTOMER_PICKER, PRODUCT_PICKER, type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import BranchSelect, { useCustomerMasterBranches } from "@/shared/components/pickers/branch-select";
import AuthorizerSelect from "./authorizer-select";
import MultiSelect from "./multi-select";

const PICKERS: Record<string, BasePickerConfig> = {
  customer_nit: CUSTOMER_PICKER,
  product_sku: PRODUCT_PICKER,
};

/** Long free text gets a text area; the API caps those at 2000 characters. */
const LONG_TEXT = 1000;

/** Numbers that may be typed below zero: «% Margen Garantizado»'s supplier minimum margin. */
const NEGATIVE_FIELDS = new Set(["supplier_min_margin_pct"]);

/**
 * The fields of a support as `form-schema` describes them, in its groups and
 * order. The creation form and the profile editor both render through here,
 * so a field the API adds shows up in both without a UI release.
 */
export default function SchemaFields({
  specs,
  draft,
  onChange,
  errors,
  rule,
  required,
  catalogs,
  after = {},
}: {
  specs: FormFieldSpec[];
  draft: Draft;
  onChange: (name: string, value: string | string[]) => void;
  errors: Record<string, string>;
  /** The chosen calc method; it decides how the supplier value is typed. */
  rule: CalcMethodRule | undefined;
  required: Set<string>;
  catalogs: SupportCatalogs | undefined;
  /** Something that belongs with a field and is not in the schema, shown right after it, full width. */
  after?: Record<string, React.ReactNode>;
}) {
  const groups: { name: string; specs: FormFieldSpec[] }[] = [];
  for (const spec of specs) {
    const group = groups.find((candidate) => candidate.name === spec.group);
    if (group) group.specs.push(spec);
    else groups.push({ name: spec.group, specs: [spec] });
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <fieldset key={group.name} className="space-y-4">
          <legend className="mb-4 text-base font-semibold">{group.name}</legend>
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {group.specs.map((spec) => (
              <Fragment key={spec.name}>
                <SchemaField
                  spec={spec}
                  value={draft[spec.name]}
                  onChange={(value) => onChange(spec.name, value)}
                  error={errors[spec.name]}
                  rule={rule}
                  isRequired={required.has(spec.name)}
                  catalogs={catalogs}
                  customerNit={typeof draft.customer_nit === "string" ? draft.customer_nit : ""}
                />
                {after[spec.name] && <div className="sm:col-span-2">{after[spec.name]}</div>}
              </Fragment>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function hintFor(spec: FormFieldSpec, rule: CalcMethodRule | undefined): string | undefined {
  if (spec.name === "calc_method" && rule?.help) return rule.help;
  // The API's help for this field speaks about the bulk file, not about typing it here.
  if (spec.name === "supplier_value") {
    // «% Margen Garantizado»: the value is the margin the supplier guarantees (API #187).
    // «Precio mínimo autorizado» (API #214): a price, not the supplier's money.
    if (rule?.value_label && rule.value_kind === "money")
      return "En pesos, sin IVA ni separador de miles, por la unidad que elijas. Es el precio más bajo al que se puede vender.";
    if (rule?.value_label) return "En porcentaje: 18 es 18 %. El margen con el apoyo que el proveedor garantiza.";
    return rule?.value_kind === "percent" ? "En porcentaje: 4,8 es 4,8 %." : "En pesos, sin separador de miles: 12500 o 12500,50.";
  }
  if (spec.type === "fraction") return spec.help || "En porcentaje: 5 es 5 %.";
  return spec.help || undefined;
}

function labelFor(spec: FormFieldSpec, rule: CalcMethodRule | undefined): string {
  if (spec.name !== "supplier_value") return spec.label;
  const unit = rule?.value_kind === "percent" ? "%" : "$";
  // A type whose value is something else says what (API #187: «Margen garantizado óptimo»).
  return rule?.value_label ? `${spec.label}: ${rule.value_label.toLowerCase()} (${unit})` : `${spec.label} (${unit})`;
}

function SchemaField({
  spec,
  value,
  onChange,
  error,
  rule,
  isRequired,
  catalogs,
  customerNit,
}: {
  spec: FormFieldSpec;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  error: string | undefined;
  rule: CalcMethodRule | undefined;
  isRequired: boolean;
  catalogs: SupportCatalogs | undefined;
  /** The NIT the form has; the branch field lists its branches. */
  customerNit: string;
}) {
  const id = useId();
  const methodLabel = useCalcMethodLabel();
  const hint = hintFor(spec, rule);
  const text = typeof value === "string" ? value : "";
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const common = { id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy };
  const field = (control: React.ReactNode, wide = false, shownHint = hint) => (
    // min-w-0: a long choice (a warehouse's name) is cut inside its control, never widening the column on a phone.
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <Field label={labelFor(spec, rule)} htmlFor={id} optional={!isRequired} hint={shownHint} error={error}>
        {control}
      </Field>
    </div>
  );

  const picker = PICKERS[spec.name];
  if (picker) {
    return (
      <PickerField config={{ ...picker, label: spec.label }} value={text} onChange={onChange} hint={hint} error={error} isRequired={isRequired} />
    );
  }
  // A category of the products master, for the margin exception by category (API #211).
  if (spec.name === "product_category") {
    return field(<CategoryField {...common} value={text} onChange={onChange} />);
  }
  // Who authorized a JDH exception (API #245): the directors a margin request may go to.
  if (spec.name === "authorized_by") {
    return field(<AuthorizerSelect {...common} value={text} onChange={onChange} />);
  }
  if (spec.name === "customer_group") {
    return field(<GroupField {...common} value={text} onChange={onChange} />);
  }
  if (spec.name === "customer_branch_id" && customerNit !== "") {
    return field(<NitBranchField {...common} nit={customerNit} value={text} onChange={onChange} />);
  }
  // «Bodega»: one of the master's warehouses by code (API #187); typed by hand on an API without them.
  if (spec.name === "warehouse" && (catalogs?.warehouses?.length ?? 0) > 0) {
    return field(
      <Dropdown
        {...common}
        value={text}
        onValueChange={onChange}
        searchable
        searchPlaceholder="Código, nombre o C.O."
        emptyMessage="Ninguna bodega coincide."
        options={[
          { value: "", label: "Sin restricción" },
          ...(catalogs?.warehouses ?? []).map((warehouse) => ({
            value: warehouse.code,
            label: `${warehouse.code} · ${warehouse.name}${warehouse.co ? ` · C.O. ${warehouse.co}` : ""}`,
          })),
          // A stored code the master no longer lists still shows, rather than an empty control.
          ...(text && !(catalogs?.warehouses ?? []).some((warehouse) => warehouse.code === text) ? [{ value: text, label: text }] : []),
        ]}
      />,
      false,
      hint ?? "Vacía, todas las bodegas."
    );
  }

  switch (spec.type) {
    case "choice":
      return field(
        <Dropdown
          {...common}
          value={text}
          onValueChange={onChange}
          placeholder="Elige una opción"
          options={[
            ...(isRequired ? [] : [{ value: "", label: "Sin definir" }]),
            ...spec.choices.map((code) => ({
              value: code,
              label:
                spec.name === "calc_method"
                  ? methodLabel(code)
                  : choiceLabel(spec.name, code, spec.name === "kind" ? catalogs?.kind_labels : undefined),
            })),
          ]}
        />
      );
    case "list": {
      const vocabulary = catalogs?.[spec.name as keyof SupportCatalogs];
      const options = toOptions(Array.isArray(vocabulary) ? vocabulary : undefined, { raw: true }).map((option) => option.value);
      if (options.length === 0) {
        return field(<Input {...common} value={text} onChange={(event) => onChange(event.target.value)} />);
      }
      return field(
        <MultiSelect
          id={id}
          options={options}
          value={Array.isArray(value) ? value : []}
          onChange={onChange}
          emptyLabel="Todas, sin restricción"
          aria-describedby={error ? `${id}-error` : undefined}
        />,
        false,
        // The API's help explains how to type several values in a file; here they are ticked.
        undefined
      );
    }
    case "date":
      return field(<DatePicker {...common} value={text} onChange={onChange} clearable placeholder="Sin fecha" />);
    case "number":
    case "fraction":
      return field(
        <Input
          {...common}
          // The decimal pad has no minus sign on iOS: a field that takes negatives gets the full keyboard.
          inputMode={NEGATIVE_FIELDS.has(spec.name) ? "text" : "decimal"}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          className={isPercentField(spec, rule) ? undefined : "tabular-nums"}
        />
      );
    default:
      if ((spec.max_length ?? 0) >= LONG_TEXT) {
        return field(
          <Textarea {...common} rows={3} maxLength={spec.max_length ?? undefined} value={text} onChange={(event) => onChange(event.target.value)} />,
          true
        );
      }
      return field(
        <Input
          {...common}
          maxLength={spec.max_length ?? undefined}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          className={spec.type === "sku" || spec.type === "nit" ? "font-mono" : undefined}
        />
      );
  }
}

/**
 * A business group of the customer master, by name (the API has no code for
 * it). The list says how many active customers each one reaches; the text
 * typed is kept as is, so a group the search does not bring can still be sent.
 */
function GroupField({
  value,
  onChange,
  ...input
}: {
  value: string;
  onChange: (value: string) => void;
  id: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const query = useDebouncedValue(value.trim());
  const groups = useBusinessGroups(query);
  const options = (groups.data ?? []).map((group) => ({
    value: group.name,
    label: group.name,
    hint: group.customers === 1 ? "1 cliente activo" : `${group.customers.toLocaleString("es-CO")} clientes activos`,
  }));
  return (
    <Autocomplete
      {...input}
      value={value}
      onValueChange={onChange}
      onSelect={(option) => onChange(option.value)}
      options={query.length >= 2 ? options : []}
      isLoading={groups.isFetching}
      emptyText={query.length >= 2 && groups.isSuccess ? "Ningún grupo con ese nombre" : undefined}
      placeholder="Escribe al menos 2 letras"
      maxLength={200}
    />
  );
}

/** One branch of the chosen NIT, or none: the support then holds for the whole NIT. */
function NitBranchField({
  nit,
  value,
  onChange,
  id,
  ...aria
}: {
  nit: string;
  value: string;
  onChange: (value: string) => void;
  id: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const branches = useCustomerMasterBranches(nit);
  return (
    <BranchSelect
      id={id}
      branches={branches.data ?? []}
      value={value}
      onValueChange={onChange}
      isLoading={branches.isPending}
      isError={branches.isError}
      {...aria}
    />
  );
}

/**
 * A field filled from a master (customer NIT, JDH reference). The form keeps
 * only the code; the name picked stays here to show it in the chip.
 */
/**
 * One category of the products master (`GET /commercial/products/options`), searchable. If the
 * list cannot be read the category is typed; the API checks it exists (422 on `product_category`).
 */
function CategoryField({
  value,
  onChange,
  ...control
}: {
  value: string;
  onChange: (value: string) => void;
  id: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const options = useProductFilterOptions(true);
  if (options.isError) {
    return <Input {...control} value={value} maxLength={200} onChange={(event) => onChange(event.target.value)} />;
  }
  const categories = options.data?.categories ?? [];
  return (
    <Dropdown
      {...control}
      value={value}
      onValueChange={onChange}
      disabled={options.isPending}
      placeholder={options.isPending ? "Cargando categorías…" : "Elige una categoría"}
      searchable
      searchPlaceholder="Buscar categoría"
      emptyMessage="Ninguna categoría coincide."
      options={[
        ...categories.map((category) => ({ value: category, label: category })),
        // A stored category the master no longer lists still shows.
        ...(value && !categories.includes(value) ? [{ value, label: value }] : []),
      ]}
    />
  );
}

function PickerField({
  config,
  value,
  onChange,
  hint,
  error,
  isRequired,
}: {
  config: BasePickerConfig;
  value: string;
  onChange: (value: string) => void;
  hint: string | undefined;
  error: string | undefined;
  isRequired: boolean;
}) {
  const [picked, setPicked] = useState<AutocompleteOption | null>(null);
  const selected = value === "" ? null : picked?.value === value ? picked : { value, label: value };
  return (
    <div className="space-y-1.5">
      <BasePicker
        config={{ ...config, label: isRequired ? config.label : `${config.label} (opcional)` }}
        selected={selected}
        onSelect={(option) => {
          setPicked(option);
          onChange(option.value);
        }}
        onClear={() => onChange("")}
      />
      {error ? (
        <p className="text-[13px] text-danger">{error}</p>
      ) : (
        hint && <p className="text-[13px] text-text-secondary">{hint}</p>
      )}
    </div>
  );
}
