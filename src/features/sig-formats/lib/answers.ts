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

function numberProblem(value: AnswerValue | undefined): boolean {
  if (isEmpty(value)) return false;
  return !Number.isFinite(Number(String(value).replace(",", ".")));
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
