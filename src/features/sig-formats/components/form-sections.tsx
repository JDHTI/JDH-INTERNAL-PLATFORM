"use client";

import { useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Field } from "@/shared/components/ui/field";
import { cn } from "@/shared/lib/utils";

import { errorKey } from "../lib/answers";
import { displayValue, scaleOf, toneOf } from "../lib/format";
import type {
  AnswerValue,
  ChecklistAnswers,
  ChecklistSection,
  FieldSpec,
  FieldsAnswers,
  FieldsSection,
  FormatDefinition,
  ItemAnswer,
  TableAnswers,
  TableSection,
} from "../types/sig-formats.types";
import { FieldControl, ScaleChoice } from "./form-controls";

/** The scale's width in a row, by its number of options: each button about 6rem. */
const SCALE_WIDTH: Record<number, string> = {
  1: "@xl/form:w-28",
  2: "@xl/form:w-52",
  3: "@xl/form:w-80",
  4: "@xl/form:w-[26rem]",
};

interface StepProps<S, A> {
  definition: FormatDefinition;
  section: S;
  answers: A;
  /** Takes an update, not a value: two quick taps must not overwrite each other. */
  onChange: (update: (current: A) => A) => void;
  errors: Record<string, string>;
  sites: string[];
  /** Prefix for the ids, unique per form. */
  idPrefix: string;
}

/** A field with its label, hint and error, for any spec of the definition. */
export function SpecField({
  id,
  spec,
  definition,
  value,
  onChange,
  error,
  sites,
}: {
  id: string;
  spec: FieldSpec;
  definition: FormatDefinition;
  value: AnswerValue | undefined;
  onChange: (next: AnswerValue | undefined) => void;
  error?: string;
  sites: string[];
}) {
  const describedBy = error ? `${id}-error` : spec.hint ? `${id}-hint` : undefined;
  const control = (
    <FieldControl
      id={id}
      spec={spec}
      value={value}
      onChange={onChange}
      scale={scaleOf(definition, spec.scale)}
      sites={sites}
      invalid={Boolean(error)}
      describedBy={describedBy}
    />
  );
  // A scale is a group of buttons, named by its own aria-label; a <label for> would point at nothing.
  if (spec.type === "choice") {
    return (
      <div className="space-y-1.5">
        <p className="text-[13px] font-medium" id={`${id}-label`}>
          {spec.label}
          {!spec.required && <span className="font-normal text-text-secondary"> (opcional)</span>}
        </p>
        {spec.hint && (
          <p id={`${id}-hint`} className="text-[13px] text-text-secondary">
            {spec.hint}
          </p>
        )}
        {control}
        {error && (
          <p id={`${id}-error`} className="text-[13px] text-danger">
            {error}
          </p>
        )}
      </div>
    );
  }
  return (
    <Field label={spec.label} htmlFor={id} optional={!spec.required} hint={spec.hint} error={error}>
      {control}
    </Field>
  );
}

/**
 * One card per item: its number, what to check and the hint, then the scale's buttons. The item's
 * extra fields (observation, improvement, FM, DM) stay folded and open on their own when the
 * answer is a finding.
 */
export function ChecklistStep({
  definition,
  section,
  answers,
  onChange,
  errors,
  sites,
  idPrefix,
}: StepProps<ChecklistSection, ChecklistAnswers>) {
  const options = scaleOf(definition, section.scale);
  const extra = section.item_fields ?? [];
  const setItem = (key: string, field: string, value: AnswerValue | undefined) =>
    onChange((current) => ({ ...current, [key]: { ...(current[key] ?? {}), [field]: value } as ItemAnswer }));

  return (
    // A card per item on the phone. Once the form is wide enough, a dense row per item inside one
    // bordered list (text left, scale right), and two columns of rows when the width allows it:
    // a 30-item section fits in about a screen instead of four.
    <ol
      className={cn(
        "space-y-3",
        "@xl/form:space-y-0 @xl/form:divide-y @xl/form:divide-border @xl/form:overflow-hidden @xl/form:rounded-lg @xl/form:border @xl/form:border-border",
        "@6xl/form:grid @6xl/form:grid-cols-2 @6xl/form:gap-px @6xl/form:divide-y-0 @6xl/form:bg-border",
        // An odd last item spans both columns, so no empty cell shows the hairline colour.
        "@6xl/form:[&>li:last-child:nth-child(odd)]:col-span-2"
      )}
    >
      {section.items.map((item) => {
        const answer = answers[item.key] ?? {};
        const id = `${idPrefix}-${section.key}-${item.key}`;
        const error = errors[errorKey.item(section.key, item.key)];
        const isFinding = toneOf(options, answer.value) === "bad";
        const name = `${item.number ? `${item.number} ` : ""}${item.label}`;
        return (
          <li
            key={item.key}
            className={cn(
              "space-y-3 rounded-lg border bg-surface p-3",
              // content-start: in two columns a cell stretches to its neighbour's height; its own
              // rows stay packed at the top instead of spreading over the gap.
              "@xl/form:grid @xl/form:grid-cols-[minmax(0,1fr)_auto] @xl/form:content-start @xl/form:items-center @xl/form:gap-x-4 @xl/form:gap-y-2 @xl/form:space-y-0 @xl/form:rounded-none @xl/form:border-0 @xl/form:px-4 @xl/form:py-2.5",
              error ? "border-danger @xl/form:bg-danger-surface" : "border-border"
            )}
          >
            <div className="min-w-0 space-y-0.5">
              <p id={`${id}-label`} className="font-medium">
                {item.number && <span className="tabular mr-1.5 text-text-secondary">{item.number}</span>}
                {item.label}
              </p>
              {item.hint && <p className="text-[13px] text-text-secondary">{item.hint}</p>}
            </div>
            {/* Fixed width in the row, so the scales of every item line up in one column. */}
            <div className={item.type === "number" ? "@xl/form:w-48" : SCALE_WIDTH[Math.min(options.length, 4)]}>
              {item.type === "number" ? (
                <FieldControl
                  id={id}
                  spec={{ key: "value", label: name, type: "number" }}
                  value={answer.value}
                  onChange={(value) => setItem(item.key, "value", value)}
                  invalid={Boolean(error)}
                  describedBy={error ? `${id}-error` : `${id}-label`}
                />
              ) : (
                <ScaleChoice
                  options={options}
                  value={answer.value}
                  onChange={(value) => setItem(item.key, "value", value)}
                  label={`${name}: ${section.answer_label ?? "respuesta"}`}
                  invalid={Boolean(error)}
                />
              )}
            </div>
            {error && (
              <p id={`${id}-error`} className="text-[13px] text-danger @xl/form:col-span-2">
                {error}
              </p>
            )}
            {extra.length > 0 && (
              <ItemExtras
                // Remounted when it becomes a finding, so it opens on its own then.
                key={isFinding ? "finding" : "plain"}
                defaultOpen={isFinding || extra.some((spec) => answer[spec.key] !== undefined)}
                fields={extra}
                isFinding={isFinding}
              >
                {extra.map((spec) => (
                  <SpecField
                    key={spec.key}
                    id={`${id}-${spec.key}`}
                    spec={spec}
                    definition={definition}
                    value={answer[spec.key]}
                    onChange={(value) => setItem(item.key, spec.key, value)}
                    error={errors[errorKey.itemField(section.key, item.key, spec.key)]}
                    sites={sites}
                  />
                ))}
              </ItemExtras>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function ItemExtras({
  defaultOpen,
  fields,
  isFinding,
  children,
}: {
  defaultOpen: boolean;
  fields: FieldSpec[];
  isFinding: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const names = fields.map((spec) => spec.label.replace(/\s*\(.*\)$/, "")).join(", ");
  return (
    <div className="border-t border-border pt-2 @xl/form:col-span-2 @xl/form:border-t-0 @xl/form:pt-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-start gap-1 rounded-sm text-left text-[13px] font-medium text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-8"
      >
        {/* The fields' names show once it opens; repeated on every closed item they were noise. */}
        <span className="min-w-0" title={names}>
          {isFinding ? "Describe el hallazgo" : "Agregar detalle"}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {/* Side by side as the row widens: four in one line on a wide single column, two per cell in two. */}
      {open && (
        <div className="mt-2 mb-1 grid gap-4 @lg/form:grid-cols-2 @5xl/form:grid-cols-4 @6xl/form:grid-cols-2">{children}</div>
      )}
    </div>
  );
}

/** What a row is known by in its folded card: its first two filled columns («Bodega · Cartón»). */
function rowTitle(section: TableSection, row: Record<string, AnswerValue>, definition: FormatDefinition) {
  const shown = section.columns
    .filter((column) => column.type !== "choice")
    .map((column) => displayValue(definition, column, row[column.key]))
    .filter((value) => value !== null);
  return shown.length > 0 ? shown.slice(0, 2).join(" · ") : null;
}

const GROUP_GRID = "grid gap-x-4 gap-y-3 @xl/form:grid-cols-2 @5xl/form:grid-cols-3";

/**
 * A group no column of which is required, folded: a lot of P.35.F.02 has 19 choices in four
 * groups and only the ones of its kind of pallet apply. Closed, it says what was answered in it.
 */
function OptionalGroup({
  title,
  definition,
  columns,
  row,
  hasError,
  children,
}: {
  title: string;
  definition: FormatDefinition;
  columns: FieldSpec[];
  row: Record<string, AnswerValue>;
  hasError: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const shown = open || hasError;
  const answered = columns.filter((column) => row[column.key] !== undefined).length;
  const findings = columns.filter(
    (column) => column.type === "choice" && toneOf(scaleOf(definition, column.scale), row[column.key]) === "bad"
  ).length;
  return (
    <div className="rounded-md border border-border">
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setOpen(!shown)}
        className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm hover:bg-canvas-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ChevronDown className={cn("size-4 shrink-0 text-text-secondary transition-transform", shown && "rotate-180")} aria-hidden="true" />
        <span className="min-w-0 flex-1 font-medium">{title}</span>
        <span className="tabular shrink-0 text-[13px] text-text-secondary">
          {answered === 0 ? "Sin calificar" : `${answered} de ${columns.length}`}
        </span>
        {findings > 0 && (
          <span className="shrink-0 rounded-sm bg-danger-badge px-2 py-0.5 text-[13px] font-medium text-danger">
            {findings} {findings === 1 ? "hallazgo" : "hallazgos"}
          </span>
        )}
      </button>
      {shown && <div className={cn(GROUP_GRID, "border-t border-border p-3")}>{children}</div>}
    </div>
  );
}

/**
 * The rows the inspector adds (an extinguisher, a person), one card each: open while it is being
 * filled, folded to its name and its findings once done. Columns under one `group` sit together
 * under its heading, as in the sheet.
 */
export function TableStep({
  definition,
  section,
  answers,
  onChange,
  errors,
  sites,
  idPrefix,
}: StepProps<TableSection, TableAnswers>) {
  const label = section.row_label ?? "Fila";
  const max = section.max_rows ?? 100;
  const min = section.min_rows ?? 0;
  const [open, setOpen] = useState<number | null>(answers.length > 0 ? answers.length - 1 : null);
  const rowsError = errors[errorKey.rows(section.key)];

  const blocks: { group: string | null; columns: FieldSpec[] }[] = [];
  for (const column of section.columns) {
    const last = blocks[blocks.length - 1];
    if (last && last.group === (column.group ?? null)) last.columns.push(column);
    else blocks.push({ group: column.group ?? null, columns: [column] });
  }

  const setCell = (index: number, column: string, value: AnswerValue | undefined) =>
    onChange((current) =>
      current.map((row, position) => {
        if (position !== index) return row;
        const next = { ...row };
        if (value === undefined) delete next[column];
        else next[column] = value;
        return next;
      })
    );

  return (
    <div className="space-y-3">
      {rowsError && (
        <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">
          {rowsError}
        </p>
      )}
      <ol className="space-y-3">
        {answers.map((row, index) => {
          const isOpen = open === index;
          const title = rowTitle(section, row, definition);
          const findings = section.columns.filter(
            (column) => column.type === "choice" && toneOf(scaleOf(definition, column.scale), row[column.key]) === "bad"
          ).length;
          const hasError = section.columns.some((column) => errors[errorKey.cell(section.key, index, column.key)]);
          const panelId = `${idPrefix}-${section.key}-${index}`;
          return (
            <li key={index} className={cn("rounded-lg border bg-surface", hasError ? "border-danger" : "border-border")}>
              <div className="flex items-center gap-2 p-1.5 pl-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? null : index)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <ChevronDown className={cn("size-4 shrink-0 text-text-secondary transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {label} {index + 1}
                    </span>
                    {title && <span className="block truncate text-[13px] text-text-secondary">{title}</span>}
                  </span>
                  {findings > 0 && (
                    <span className="shrink-0 rounded-sm bg-danger-badge px-2 py-0.5 text-[13px] font-medium text-danger">
                      {findings} {findings === 1 ? "hallazgo" : "hallazgos"}
                    </span>
                  )}
                  {hasError && !isOpen && (
                    <span className="shrink-0 rounded-sm bg-danger-badge px-2 py-0.5 text-[13px] font-medium text-danger">Incompleta</span>
                  )}
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="max-md:size-11"
                  disabled={answers.length <= Math.max(min, 1)}
                  aria-label={`Quitar ${label.toLowerCase()} ${index + 1}`}
                  title={`Quitar ${label.toLowerCase()} ${index + 1}`}
                  onClick={() => {
                    onChange((current) => current.filter((_, position) => position !== index));
                    setOpen(null);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              {isOpen && (
                <div id={panelId} className="space-y-5 border-t border-border p-3 @xl/form:p-4">
                  {blocks.map((block, blockIndex) => {
                    const fields = block.columns.map((column) => (
                      <SpecField
                        key={column.key}
                        id={`${panelId}-${column.key}`}
                        spec={column}
                        definition={definition}
                        value={row[column.key]}
                        onChange={(value) => setCell(index, column.key, value)}
                        error={errors[errorKey.cell(section.key, index, column.key)]}
                        sites={sites}
                      />
                    ));
                    if (block.group && block.columns.every((column) => !column.required)) {
                      return (
                        <OptionalGroup
                          key={blockIndex}
                          title={block.group}
                          definition={definition}
                          columns={block.columns}
                          row={row}
                          hasError={block.columns.some((column) => errors[errorKey.cell(section.key, index, column.key)])}
                        >
                          {fields}
                        </OptionalGroup>
                      );
                    }
                    // A group of scales (Cilindro, Revisión estado general) fills the row in up to
                    // three columns, so four options per scale keep their words; the plain data
                    // (ubicación, tipo, capacidad) in up to four.
                    return block.group ? (
                      <fieldset key={blockIndex} className="space-y-3">
                        <legend className="mb-3 text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">
                          {block.group}
                        </legend>
                        <div className={GROUP_GRID}>{fields}</div>
                      </fieldset>
                    ) : (
                      <div key={blockIndex} className="grid gap-4 @lg/form:grid-cols-2 @3xl/form:grid-cols-3 @5xl/form:grid-cols-4">
                        {fields}
                      </div>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        size="lg"
        className="w-full max-md:h-11 sm:w-auto"
        disabled={answers.length >= max}
        onClick={() => {
          onChange((current) => [...current, {}]);
          setOpen(answers.length);
        }}
      >
        <Plus aria-hidden="true" />
        {label}
      </Button>
      {answers.length >= max && (
        <p className="text-[13px] text-text-secondary">
          El formato admite hasta {max} {max === 1 ? label.toLowerCase() : "filas"}.
        </p>
      )}
    </div>
  );
}

/** Free text: the general observations of the F.06. */
export function FieldsStep({
  definition,
  section,
  answers,
  onChange,
  errors,
  sites,
  idPrefix,
}: StepProps<FieldsSection, FieldsAnswers>) {
  return (
    <div className="grid gap-4 @4xl/form:grid-cols-2">
      {section.fields.map((spec) => (
        <SpecField
          key={spec.key}
          id={`${idPrefix}-${section.key}-${spec.key}`}
          spec={spec}
          definition={definition}
          value={answers[spec.key]}
          onChange={(value) =>
            onChange((current) => {
              const next = { ...current };
              if (value === undefined) delete next[spec.key];
              else next[spec.key] = value;
              return next;
            })
          }
          error={errors[errorKey.field(section.key, spec.key)]}
          sites={sites}
        />
      ))}
    </div>
  );
}
