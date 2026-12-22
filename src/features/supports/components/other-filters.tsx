"use client";

import { useId, useState } from "react";
import { Plus, SlidersHorizontal, Trash2, X } from "lucide-react";

import { Autocomplete } from "@/shared/components/ui/autocomplete";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dialog, DialogFooter } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Input } from "@/shared/components/ui/input";
import { Segmented } from "@/shared/components/ui/segmented";
import { Textarea } from "@/shared/components/ui/textarea";

import {
  conditionText,
  draftForField,
  draftOf,
  EMPTY_DRAFT,
  filterableFields,
  MAX_CONDITIONS,
  opLabel,
  opsOf,
  picksFromList,
  readCondition,
  takesList,
  takesNoValue,
  valueLabel,
  type ConditionDraft,
  type OtherFilters,
} from "../lib/filter-conditions";
import { toOptions } from "../lib/format";
import type { FilterCondition, FilterField, FilterOp, SupportCatalogs, VocabularyEntry } from "../types/support.types";
import { useAuthorizerNames } from "./authorizer-select";
import MultiSelect from "./multi-select";

interface FiltersProps {
  /** The ones in use; what is edited here applies all at once. */
  filters: OtherFilters;
  /** The API's catalog of fields. */
  fields: FilterField[];
  onChange: (next: OtherFilters) => void;
}

/** The button of the master's bar and the dialog where the conditions are written. */
export function OtherFiltersButton({ filters, fields, catalogs, onChange }: FiltersProps & { catalogs: SupportCatalogs | undefined }) {
  const [open, setOpen] = useState(false);
  const count = filters.conditions.length;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={fields.length === 0} aria-haspopup="dialog" className="max-md:h-11">
        <SlidersHorizontal aria-hidden="true" />
        Otros filtros
        {count > 0 && (
          <Badge tone="info" className="tabular-nums">
            {count}
            <span className="sr-only"> {count === 1 ? "activo" : "activos"}</span>
          </Badge>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="Otros filtros" isForm wide>
        {open && (
          <FiltersForm
            filters={filters}
            fields={fields}
            catalogs={catalogs}
            onCancel={() => setOpen(false)}
            onChange={(next) => {
              setOpen(false);
              onChange(next);
            }}
          />
        )}
      </Dialog>
    </>
  );
}

/** The conditions in use, each one removable. */
export function OtherFiltersChips({ filters, fields, onChange }: FiltersProps) {
  if (filters.conditions.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {filters.conditions.length > 1 && (
        <span className="text-text-secondary">{filters.match === "any" ? "Cumple alguna:" : "Cumple todas:"}</span>
      )}
      <ul className="contents" aria-label="Otros filtros activos">
        {filters.conditions.map((condition, index) => {
          const full = conditionText(condition, fields, false);
          return (
            <li key={`${index}-${full}`} className="inline-flex max-w-full items-center gap-1 rounded-sm bg-canvas-subtle py-0.5 pl-2 pr-0.5">
              <span className="min-w-0 truncate" title={full}>{conditionText(condition, fields)}</span>
              <button
                type="button"
                onClick={() => onChange({ ...filters, conditions: filters.conditions.filter((_, i) => i !== index) })}
                aria-label={`Quitar el filtro: ${full}`}
                className="flex size-6 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-11"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface Row {
  key: number;
  draft: ConditionDraft;
}

function FiltersForm({
  filters,
  fields,
  catalogs,
  onCancel,
  onChange,
}: FiltersProps & { catalogs: SupportCatalogs | undefined; onCancel: () => void }) {
  const [match, setMatch] = useState(filters.match);
  const [rows, setRows] = useState<Row[]>(() =>
    filters.conditions.length > 0
      ? filters.conditions.map((condition, key) => ({ key, draft: draftOf(condition, fields) }))
      : [{ key: 0, draft: EMPTY_DRAFT }]
  );
  const [errors, setErrors] = useState<Record<number, string>>({});
  const options = filterableFields(fields);

  const setDraft = (key: number, draft: ConditionDraft) => {
    setRows((current) => current.map((row) => (row.key === key ? { key, draft } : row)));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const conditions: FilterCondition[] = [];
    const found: Record<number, string> = {};
    for (const { key, draft } of rows) {
      const field = fields.find((candidate) => candidate.field === draft.field);
      // A row left without a field says nothing yet: it is not a filter.
      if (!field) continue;
      const read = readCondition(draft, field);
      if ("error" in read) found[key] = read.error;
      else conditions.push(read.condition);
    }
    setErrors(found);
    if (Object.keys(found).length === 0) onChange({ match, conditions });
  };

  return (
    <form onSubmit={submit} noValidate>
      {/* The minimum height leaves room for a field's list to open under its row. */}
      <div className="min-h-80 space-y-4">
        {rows.length > 1 && (
          <Segmented
            label="Cómo se combinan las condiciones"
            value={match}
            onChange={setMatch}
            options={[
              { value: "all", label: "Cumplir todas" },
              { value: "any", label: "Cumplir alguna" },
            ]}
          />
        )}
        <ul className="space-y-3 max-sm:divide-y max-sm:divide-border">
          {rows.map((row, index) => (
            <ConditionRow
              key={row.key}
              position={index + 1}
              draft={row.draft}
              options={options}
              catalogs={catalogs}
              error={errors[row.key] || null}
              onChange={(draft) => setDraft(row.key, draft)}
              onRemove={() => setRows((current) => current.filter((item) => item.key !== row.key))}
            />
          ))}
        </ul>
        <Button
          variant="outline"
          size="sm"
          className="max-md:h-11"
          disabled={rows.length >= MAX_CONDITIONS}
          onClick={() => setRows((current) => [...current, { key: Math.max(-1, ...current.map((row) => row.key)) + 1, draft: EMPTY_DRAFT }])}
        >
          <Plus aria-hidden="true" /> Agregar condición
        </Button>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">Aplicar</Button>
      </DialogFooter>
    </form>
  );
}

/** The supplier's value is money or a fraction, by the support's type: the field alone cannot say. */
const FIELD_HINTS: Record<string, string> = { supplier_value: "En los tipos en %, 5 % se escribe 0,05." };

function ConditionRow({
  position,
  draft,
  options,
  catalogs,
  error,
  onChange,
  onRemove,
}: {
  position: number;
  draft: ConditionDraft;
  options: FilterField[];
  catalogs: SupportCatalogs | undefined;
  error: string | null;
  onChange: (draft: ConditionDraft) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const field = options.find((candidate) => candidate.field === draft.field);
  const hint = field ? FIELD_HINTS[field.field] : undefined;
  return (
    <li className="space-y-1 max-sm:pb-3">
      <div role="group" aria-label={`Condición ${position}`} className="grid gap-2 sm:grid-cols-[1.2fr_1fr_1.4fr_auto] sm:items-start">
        <Dropdown
          aria-label="Campo"
          value={draft.field}
          onValueChange={(name) => {
            const next = options.find((candidate) => candidate.field === name);
            if (next) onChange(draftForField(next));
          }}
          placeholder="Elige un campo"
          searchable
          searchPlaceholder="Buscar campo"
          emptyMessage="Ningún campo coincide."
          options={options.map((candidate) => ({ value: candidate.field, label: candidate.label }))}
        />
        {field ? (
          <Dropdown
            aria-label="Operador"
            value={draft.op}
            onValueChange={(next) => {
              const op = next as FilterOp;
              // One value and a list are written apart: the value of the other kind does not carry over.
              onChange(takesList(op) === takesList(draft.op) ? { ...draft, op } : { ...EMPTY_DRAFT, field: draft.field, op });
            }}
            options={opsOf(field).map((op) => ({ value: op, label: opLabel(field.type, op) }))}
          />
        ) : (
          <span className="max-sm:hidden" />
        )}
        <div className="min-w-0">
          {field && !takesNoValue(draft.op) && (
            <ValueControl
              field={field}
              draft={draft}
              catalogs={catalogs}
              onChange={onChange}
              invalid={error !== null}
              describedBy={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            />
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Quitar la condición ${position}`} className="max-sm:justify-self-end">
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-danger">{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="text-[13px] text-text-secondary">{hint}</p>
      )}
    </li>
  );
}

/** What a value is written with depends on the field's type and the operator. */
function ValueControl({
  field,
  draft,
  catalogs,
  onChange,
  invalid,
  describedBy,
}: {
  field: FilterField;
  draft: ConditionDraft;
  catalogs: SupportCatalogs | undefined;
  onChange: (draft: ConditionDraft) => void;
  invalid: boolean;
  describedBy: string | undefined;
}) {
  const aria = { "aria-invalid": invalid || undefined, "aria-describedby": describedBy };
  const setText = (text: string) => onChange({ ...draft, text });

  if (takesList(draft.op)) {
    const known =
      field.type === "array"
        ? // The scope's values come from the customers master, through the catalogs.
          toOptions(vocabularyOf(catalogs, field.field), { raw: true }).map((option) => option.value)
        : (field.values ?? []);
    if (picksFromList(field) && known.length > 0) {
      return (
        <MultiSelect
          aria-label={`Valores de ${field.label}`}
          options={known}
          value={draft.list}
          onChange={(list) => onChange({ ...draft, list })}
          emptyLabel="Elige los valores"
          labelOf={field.type === "array" ? undefined : (value) => valueLabel(field, value)}
          aria-describedby={describedBy}
        />
      );
    }
    return (
      <Textarea {...aria} aria-label={`Valores de ${field.label}, uno por línea`} rows={3} placeholder="Uno por línea" value={draft.text} onChange={(event) => setText(event.target.value)} />
    );
  }

  if (field.type === "enum" || field.type === "bool") {
    const values = field.type === "bool" ? [["true", "Sí"], ["false", "No"]] : (field.values ?? []).map((value) => [value, valueLabel(field, value)]);
    return (
      <Dropdown
        {...aria}
        aria-label={`Valor de ${field.label}`}
        value={draft.text}
        onValueChange={setText}
        placeholder="Elige un valor"
        options={values.map(([value, label]) => ({ value, label }))}
      />
    );
  }

  const between = draft.op === "between";
  const one = (value: string, set: (next: string) => void, label: string) => {
    if (field.type === "date" || field.type === "datetime") return <DatePicker {...aria} aria-label={label} value={value} onChange={set} clearable />;
    if (field.type === "number") {
      return (
        <span className="flex items-center gap-1.5">
          {/* The decimal pad has no minus sign on iOS, and a margin may be negative. */}
          <Input {...aria} aria-label={field.percent ? `${label}, en porcentaje` : label} inputMode={field.percent ? "text" : "decimal"} value={value} onChange={(event) => set(event.target.value)} className="tabular-nums" />
          {field.percent && <span className="text-sm text-text-secondary" aria-hidden="true">%</span>}
        </span>
      );
    }
    if (field.field === "authorized_by") return <AuthorizerText {...aria} aria-label={label} value={value} onChange={set} />;
    return <Input {...aria} aria-label={label} value={value} onChange={(event) => set(event.target.value)} />;
  };
  if (!between) return one(draft.text, setText, `Valor de ${field.label}`);
  return (
    <div className="grid grid-cols-2 gap-2">
      {one(draft.text, setText, `${field.label}, desde`)}
      {one(draft.to, (to) => onChange({ ...draft, to }), `${field.label}, hasta`)}
    </div>
  );
}

function vocabularyOf(catalogs: SupportCatalogs | undefined, name: string): VocabularyEntry[] | undefined {
  return name === "regionals" || name === "business_units" || name === "channels" ? catalogs?.[name] : undefined;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The directors as suggestions over free text: the stored values include old names and emails. */
function AuthorizerText({
  value,
  onChange,
  ...input
}: {
  value: string;
  onChange: (value: string) => void;
  "aria-label": string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const { people } = useAuthorizerNames();
  const typed = fold(value.trim());
  return (
    <Autocomplete
      {...input}
      value={value}
      onValueChange={onChange}
      onSelect={(option) => onChange(option.value)}
      options={[...people.keys()].filter((name) => fold(name).includes(typed) && name !== value).map((name) => ({ value: name, label: name }))}
    />
  );
}
