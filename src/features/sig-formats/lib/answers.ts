import type {
  AnswerValue,
  ChecklistAnswers,
  FieldSpec,
  FieldsAnswers,
  FormatDefinition,
  InspectionRequest,
  SectionAnswers,
  SectionSpec,
  TableAnswers,
  TableSection,
} from "../types/sig-formats.types";

export interface Draft {
  inspectedOn: string;
  inspectorName: string;
  observations: string;
  header: Record<string, AnswerValue>;
  sections: Record<string, SectionAnswers>;
}

/** A table starts with the rows it requires, and one row at least, ready to fill. */
export function startingRows(section: TableSection): number {
  return Math.max(section.min_rows ?? 0, 1);
}

export function emptyDraft(definition: FormatDefinition, today: string): Draft {
  const sections: Record<string, SectionAnswers> = {};
  for (const section of definition.sections) {
    sections[section.key] =
      section.kind === "table" ? Array.from({ length: startingRows(section) }, () => ({})) : {};
  }
  return { inspectedOn: today, inspectorName: "", observations: "", header: {}, sections };
}

const isEmpty = (value: AnswerValue | undefined) =>
  value === undefined || (typeof value === "string" && value.trim() === "");

const hasValues = (row: Record<string, AnswerValue | undefined>) =>
  Object.values(row).some((value) => !isEmpty(value));

/** Keys of the problems, so each field can mark itself. */
export const errorKey = {
  inspectedOn: () => "inspected_on",
  header: (field: string) => `h:${field}`,
  item: (section: string, item: string) => `c:${section}:${item}`,
  itemField: (section: string, item: string, field: string) => `c:${section}:${item}:${field}`,
  rows: (section: string) => `t:${section}`,
  cell: (section: string, row: number, column: string) => `t:${section}:${row}:${column}`,
  field: (section: string, field: string) => `f:${section}:${field}`,
};

/** What a step lacks, by field: the step's index is 0 for the header, then one per section. */
export interface DraftErrors {
  byKey: Record<string, string>;
  /** Readable list, in the form's order. */
  messages: { step: number; text: string }[];
}

/** A figure as it was typed, with a decimal comma or point; NaN when it is not a number. */
const toFigure = (value: AnswerValue | undefined) => Number(String(value).replace(",", "."));

function numberProblem(value: AnswerValue | undefined): boolean {
  return !isEmpty(value) && !Number.isFinite(toFigure(value));
}

/**
 * The checks the API makes, done before sending so the person sees them by the field: what is
 * required, a date that is not in the future, a number that is a number. The API's 422 remains
 * the last word.
 */
export function validateDraft(definition: FormatDefinition, draft: Draft, today: string): DraftErrors {
  const byKey: Record<string, string> = {};
  const messages: DraftErrors["messages"] = [];
  const add = (step: number, key: string, text: string, where: string) => {
    if (byKey[key]) return;
    byKey[key] = text;
    messages.push({ step, text: `${where}: ${text}` });
  };

  if (!draft.inspectedOn) add(0, errorKey.inspectedOn(), "Indica la fecha de la inspección.", "Datos generales");
  else if (draft.inspectedOn > today)
    add(0, errorKey.inspectedOn(), "La fecha no puede ser posterior a hoy.", "Datos generales");

  const checkField = (step: number, key: string, spec: FieldSpec, value: AnswerValue | undefined, where: string) => {
    if (spec.required && isEmpty(value)) add(step, key, `Falta «${spec.label}».`, where);
    else if (spec.type === "number" && numberProblem(value)) add(step, key, `«${spec.label}» debe ser un número.`, where);
    else if (spec.type === "number" && spec.min !== undefined && !isEmpty(value) && toFigure(value) < spec.min)
      add(step, key, `«${spec.label}» debe ser ${spec.min} o más.`, where);
  };

  for (const spec of definition.header) {
    checkField(0, errorKey.header(spec.key), spec, draft.header[spec.key], "Datos generales");
  }

  definition.sections.forEach((section, index) => {
    const step = index + 1;
    const answers = draft.sections[section.key];
    if (section.kind === "checklist") {
      const values = (answers ?? {}) as ChecklistAnswers;
      for (const item of section.items) {
        const answer = values[item.key] ?? {};
        const name = `${item.number ? `${item.number} ` : ""}${item.label}`;
        if (section.required !== false && isEmpty(answer.value)) {
          add(step, errorKey.item(section.key, item.key), item.type === "number" ? "Anota el dato." : "Elige una respuesta.", `${section.title} › ${name}`);
        } else if (item.type === "number" && numberProblem(answer.value)) {
          add(step, errorKey.item(section.key, item.key), "Debe ser un número.", `${section.title} › ${name}`);
        }
        for (const spec of section.item_fields ?? []) {
          checkField(step, errorKey.itemField(section.key, item.key, spec.key), spec, answer[spec.key], `${section.title} › ${name}`);
        }
      }
    } else if (section.kind === "table") {
      const rows = ((answers ?? []) as TableAnswers).filter(hasValues);
      const label = section.row_label ?? "Fila";
      const minimum = section.min_rows ?? 0;
      if (rows.length < minimum) {
        add(step, errorKey.rows(section.key), `Registra al menos ${minimum} ${minimum === 1 ? label.toLowerCase() : "filas"}.`, section.title);
      }
      ((answers ?? []) as TableAnswers).forEach((row, rowIndex) => {
        if (!hasValues(row)) return;
        for (const spec of section.columns) {
          checkField(step, errorKey.cell(section.key, rowIndex, spec.key), spec, row[spec.key], `${section.title} › ${label} ${rowIndex + 1}`);
        }
      });
    } else {
      const values = (answers ?? {}) as FieldsAnswers;
      for (const spec of section.fields) {
        checkField(step, errorKey.field(section.key, spec.key), spec, values[spec.key], section.title);
      }
    }
  });

  return { byKey, messages };
}

function clean(values: Record<string, AnswerValue | undefined>): Record<string, AnswerValue> {
  const result: Record<string, AnswerValue> = {};
  for (const [key, value] of Object.entries(values)) {
    if (isEmpty(value)) continue;
    result[key] = typeof value === "string" ? value.trim() : (value as AnswerValue);
  }
  return result;
}

function cleanSection(section: SectionSpec, answers: SectionAnswers | undefined): SectionAnswers {
  if (section.kind === "table") {
    return ((answers ?? []) as TableAnswers).map(clean).filter((row) => Object.keys(row).length > 0);
  }
  if (section.kind === "checklist") {
    const result: ChecklistAnswers = {};
    for (const [key, answer] of Object.entries((answers ?? {}) as ChecklistAnswers)) {
      const entry = clean(answer);
      if (Object.keys(entry).length > 0) result[key] = entry;
    }
    return result;
  }
  return clean((answers ?? {}) as FieldsAnswers);
}

/** How far a step is: answered over total, or a count of rows for a table. */
export type StepProgress = { kind: "ratio"; done: number; total: number } | { kind: "rows"; count: number; label: string };

/** One entry per step but the closing: the header, then each section. */
export function stepProgress(definition: FormatDefinition, draft: Draft): StepProgress[] {
  const required = definition.header.filter((spec) => spec.required);
  const header: StepProgress = {
    kind: "ratio",
    done: (draft.inspectedOn ? 1 : 0) + required.filter((spec) => !isEmpty(draft.header[spec.key])).length,
    total: required.length + 1,
  };
  return [
    header,
    ...definition.sections.map((section): StepProgress => {
      const answers = draft.sections[section.key];
      if (section.kind === "checklist") {
        const values = (answers ?? {}) as ChecklistAnswers;
        return {
          kind: "ratio",
          done: section.items.filter((item) => !isEmpty(values[item.key]?.value)).length,
          total: section.items.length,
        };
      }
      if (section.kind === "table") {
        return { kind: "rows", count: ((answers ?? []) as TableAnswers).filter(hasValues).length, label: section.row_label ?? "Fila" };
      }
      const values = (answers ?? {}) as FieldsAnswers;
      return { kind: "ratio", done: section.fields.filter((spec) => !isEmpty(values[spec.key])).length, total: section.fields.length };
    }),
  ];
}

/** The answers with a `bad` tone, where they are: «2. Equipos › 2.1 Montacargas», «Extintor 2 › Golpes». */
export function findingsOf(definition: FormatDefinition, draft: Draft): { step: number; text: string }[] {
  const found: { step: number; text: string }[] = [];
  const isBad = (scale: string | undefined, value: AnswerValue | undefined) =>
    value !== undefined && (definition.scales[scale ?? ""] ?? []).some((option) => option.value === String(value) && option.tone === "bad");
  definition.sections.forEach((section, index) => {
    const answers = draft.sections[section.key];
    if (section.kind === "checklist") {
      const values = (answers ?? {}) as ChecklistAnswers;
      for (const item of section.items) {
        if (item.type !== "number" && isBad(section.scale, values[item.key]?.value)) {
          found.push({ step: index + 1, text: `${item.number ? `${item.number} ` : ""}${item.label}` });
        }
      }
    } else if (section.kind === "table") {
      ((answers ?? []) as TableAnswers).forEach((row, rowIndex) => {
        for (const column of section.columns) {
          if (column.type === "choice" && isBad(column.scale, row[column.key])) {
            found.push({ step: index + 1, text: `${section.row_label ?? "Fila"} ${rowIndex + 1} › ${column.group ? `${column.group}: ` : ""}${column.label}` });
          }
        }
      });
    }
  });
  return found;
}

/** The body of POST /formats/{slug}/inspections: only what has a value. */
export function toRequest(definition: FormatDefinition, draft: Draft): InspectionRequest {
  const sections: Record<string, SectionAnswers> = {};
  for (const section of definition.sections) sections[section.key] = cleanSection(section, draft.sections[section.key]);
  return {
    inspected_on: draft.inspectedOn,
    header: clean(draft.header),
    sections,
    inspector_name: draft.inspectorName.trim() || undefined,
    observations: draft.observations.trim() || undefined,
  };
}
