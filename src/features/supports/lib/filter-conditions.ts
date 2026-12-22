import type { FieldType, FilterCondition, FilterField, FilterGroup, FilterOp } from "../types/support.types";
import { NUMBER_ERROR, toDecimal, toInput } from "./form-values";
import { choiceLabel, formatDay } from "./format";

/**
 * «Otros filtros» of the supports master: conditions a person adds over any field the API's
 * catalog publishes. Kept as the API takes them, except the moments (`datetime`), which are kept
 * as days and turned into Bogotá's start or end of day when they are sent.
 */
export interface OtherFilters {
  match: "all" | "any";
  conditions: FilterCondition[];
}

export const NO_OTHER_FILTERS: OtherFilters = { match: "all", conditions: [] };

/** The API's limits: conditions per group, and values in one condition. */
export const MAX_CONDITIONS = 50;
const MAX_VALUES = 500;

/** Internal fields: nobody filters by them. */
const TECHNICAL_FIELDS = new Set(["id", "source", "unit_basis_source"]);

const NO_VALUE_OPS: FilterOp[] = ["is_null", "not_null", "is_empty", "not_empty"];
const LIST_OPS: FilterOp[] = ["in", "nin", "overlaps", "contains_all"];

export const takesNoValue = (op: FilterOp) => NO_VALUE_OPS.includes(op);
export const takesList = (op: FilterOp) => LIST_OPS.includes(op);
const isDay = (type: FieldType) => type === "date" || type === "datetime";

const OP_LABELS: Record<FilterOp, string> = {
  eq: "es",
  neq: "no es",
  in: "es alguno de",
  nin: "no es ninguno de",
  contains: "contiene",
  starts_with: "empieza por",
  gt: "mayor que",
  gte: "mayor o igual que",
  lt: "menor que",
  lte: "menor o igual que",
  between: "entre",
  overlaps: "incluye alguno de",
  contains_all: "incluye todos",
  is_null: "está vacío",
  not_null: "no está vacío",
  is_empty: "está vacío",
  not_empty: "no está vacío",
};

const DAY_OP_LABELS: Partial<Record<FilterOp, string>> = { gt: "después del", gte: "desde el", lt: "antes del", lte: "hasta el" };

export const opLabel = (type: FieldType, op: FilterOp) => (isDay(type) ? DAY_OP_LABELS[op] : undefined) ?? OP_LABELS[op];

/** The operators offered: a list of numbers or days is a range, and a moment is never «equal» to a day. */
export function opsOf(field: FilterField): FilterOp[] {
  const left: FilterOp[] = field.type === "datetime" ? ["in", "eq", "neq"] : field.type === "number" || field.type === "date" ? ["in"] : [];
  return field.operators.filter((op) => op in OP_LABELS && !left.includes(op));
}

/** The fields people may filter by, by name. */
export const filterableFields = (fields: FilterField[]) =>
  fields.filter((field) => !TECHNICAL_FIELDS.has(field.field) && opsOf(field).length > 0).sort((a, b) => a.label.localeCompare(b.label, "es"));

/** How a value of a closed list reads: the API's label, else the screens' own. */
export const valueLabel = (field: FilterField, value: string) => field.value_labels?.[value] ?? choiceLabel(field.field, value);

const isOneValue = (field: FilterField, value: unknown): boolean => {
  if (field.type === "bool") return typeof value === "boolean";
  if (field.type === "number") return typeof value === "number" && Number.isFinite(value);
  if (typeof value !== "string" || value.trim() === "") return false;
  if (isDay(field.type)) return /^\d{4}-\d{2}-\d{2}$/.test(value);
  return field.type === "enum" || field.type === "issues" ? (field.values ?? []).includes(value) : true;
};

/** Whether the API would take the condition: a stored one may name a field or a value that is gone. */
function isUsable({ field: name, op, value }: FilterCondition, fields: FilterField[]): boolean {
  const field = fields.find((candidate) => candidate.field === name);
  if (!field || TECHNICAL_FIELDS.has(name) || !opsOf(field).includes(op)) return false;
  if (takesNoValue(op)) return true;
  if (!takesList(op) && op !== "between") return isOneValue(field, value);
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_VALUES || !value.every((item) => isOneValue(field, item))) return false;
  return op !== "between" || (value.length === 2 && value[0] <= value[1]);
}

/**
 * The stored filters the catalog still admits. What this returns is what the list, the chips and
 * the mass actions use: one the API would refuse never reaches any of them.
 */
export const usableFilters = (stored: OtherFilters, fields: FilterField[]): OtherFilters => ({
  match: stored.match,
  conditions: stored.conditions.filter((condition) => isUsable(condition, fields)).slice(0, MAX_CONDITIONS),
});

/** What the browser stored, or null when it is not a set of filters. */
export function parseOtherFilters(stored: unknown): OtherFilters | null {
  const { match, conditions } = (stored ?? {}) as Partial<OtherFilters>;
  if ((match !== "all" && match !== "any") || !Array.isArray(conditions)) return null;
  return { match, conditions: conditions.filter((item) => typeof item?.field === "string" && typeof item.op === "string") };
}

// Colombia has no daylight saving time.
const startOfDay = (day: string) => `${day}T00:00:00-05:00`;
const endOfDay = (day: string) => `${day}T23:59:59.999999-05:00`;

function toApi({ field, op, value }: FilterCondition, fields: FilterField[]): FilterCondition {
  if (takesNoValue(op)) return { field, op };
  if (fields.find((candidate) => candidate.field === field)?.type !== "datetime") return { field, op, value };
  if (op === "between") {
    const [from, to] = value as string[];
    return { field, op, value: [startOfDay(from), endOfDay(to)] };
  }
  return { field, op, value: op === "gt" || op === "lte" ? endOfDay(String(value)) : startOfDay(String(value)) };
}

/**
 * The conditions of a search: the screen's own, and the person's in a group of their own, so
 * «Cumplir alguna» never loosens the screen's (which `match: "all"` always joins).
 */
export function searchConditions(own: FilterCondition[], other: OtherFilters, fields: FilterField[]): Array<FilterCondition | FilterGroup> {
  if (other.conditions.length === 0) return own;
  return [...own, { match: other.match, conditions: other.conditions.map((condition) => toApi(condition, fields)) }];
}

const numberFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 6 });

function oneValueText(field: FilterField, value: unknown): string {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "number") return field.percent ? `${numberFormat.format(Number((value * 100).toFixed(6)))} %` : numberFormat.format(value);
  const text = String(value);
  if (isDay(field.type)) return formatDay(text);
  return field.type === "enum" || field.type === "issues" ? valueLabel(field, text) : text;
}

/** «Margen objetivo mayor que 5 %», as the chip says it. `short` cuts a long list of values. */
export function conditionText({ field: name, op, value }: FilterCondition, fields: FilterField[], short = true): string {
  const field = fields.find((candidate) => candidate.field === name);
  if (!field) return name;
  const start = `${field.label} ${opLabel(field.type, op)}`;
  if (takesNoValue(op)) return start;
  if (!Array.isArray(value)) return `${start} ${oneValueText(field, value)}`;
  const texts = value.map((item) => oneValueText(field, item));
  if (op === "between") return `${start} ${texts.join(" y ")}`;
  return short && texts.length > 3 ? `${start} ${texts.slice(0, 2).join(", ")} y ${texts.length - 2} más` : `${start} ${texts.join(", ")}`;
}

/** A condition while it is being written. */
export interface ConditionDraft {
  field: string;
  op: FilterOp;
  /** The value, or the first of a range; a list of free text goes one per line. */
  text: string;
  to: string;
  /** The ticked values of a closed list. */
  list: string[];
}

export const EMPTY_DRAFT: ConditionDraft = { field: "", op: "eq", text: "", to: "", list: [] };

/** Whether a condition's list is ticked from known values, or written. */
export const picksFromList = (field: FilterField) => field.type === "enum" || field.type === "issues" || field.type === "array";

/** A field just chosen: free text starts at «contiene», which finds what one half remembers. */
export function draftForField(field: FilterField): ConditionDraft {
  const ops = opsOf(field);
  return { ...EMPTY_DRAFT, field: field.field, op: ops.includes("contains") ? "contains" : ops[0] };
}

export function draftOf({ field: name, op, value }: FilterCondition, fields: FilterField[]): ConditionDraft {
  const field = fields.find((candidate) => candidate.field === name);
  const draft: ConditionDraft = { ...EMPTY_DRAFT, field: name, op };
  if (!field || takesNoValue(op)) return draft;
  const text = (item: unknown) => (typeof item === "number" ? toInput(item, field.percent === true).replace(".", ",") : String(item));
  if (op === "between") {
    const [from, to] = value as unknown[];
    return { ...draft, text: text(from), to: text(to) };
  }
  if (takesList(op)) {
    const items = (value as unknown[]).map(String);
    return picksFromList(field) ? { ...draft, list: items } : { ...draft, text: items.join("\n") };
  }
  return { ...draft, text: text(value) };
}

/** The written condition as the API takes it, or what is wrong with it. */
export function readCondition(draft: ConditionDraft, field: FilterField): { condition: FilterCondition } | { error: string } {
  const { op } = draft;
  const done = (value?: unknown) => ({ condition: { field: field.field, op, ...(value === undefined ? {} : { value }) } });
  if (takesNoValue(op)) return done();
  if (takesList(op)) {
    // Ticked, or written one per line (free text, and an array field without a catalog).
    const values = draft.list.length > 0 ? draft.list : [...new Set(draft.text.split("\n").map((item) => item.trim()).filter(Boolean))];
    if (values.length === 0) return { error: "Elige al menos un valor." };
    return values.length > MAX_VALUES ? { error: `Son ${values.length} valores: el máximo es ${MAX_VALUES}.` } : done(values);
  }
  const texts = op === "between" ? [draft.text, draft.to] : [draft.text];
  if (texts.some((text) => text.trim() === "")) return { error: op === "between" ? "Completa los dos valores." : "Falta el valor." };
  if (field.type === "bool") return done(draft.text === "true");
  const values = field.type === "number" ? texts.map((text) => toDecimal(text, field.percent === true)) : texts.map((text) => text.trim());
  if (values.some((value) => value === null)) return { error: NUMBER_ERROR };
  if (op !== "between") return done(values[0]);
  return values[0]! > values[1]! ? { error: "El primer valor debe ser menor que el segundo." } : done(values);
}
