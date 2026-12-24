import {
  Biohazard,
  Boxes,
  BriefcaseMedical,
  Bug,
  Building2,
  ChartPie,
  ClipboardList,
  Droplets,
  FireExtinguisher,
  Forklift,
  HardHat,
  House,
  Leaf,
  Recycle,
  ShieldCheck,
  SprayCan,
  Toilet,
  type LucideIcon,
} from "lucide-react";

import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";
import { formatIso } from "@/shared/lib/iso-date";
import { toNumber, type Decimal } from "@/shared/lib/format";

import type {
  AnswerValue,
  FormatDefinition,
  FormatSummary,
  ItemAnswer,
  ScaleOption,
  SectionAnswers,
  TableAnswers,
  Tone,
} from "../types/sig-formats.types";

const FORMATS_SEGMENT = SIG_FORMATS_SEGMENT;

/** Every format's inspections in one list (GET /formats/inspections); also the detail's parent. */
export const ALL_INSPECTIONS_SEGMENT = "inspecciones";

/** The icons the API names for each format (`icon`); a new one falls back to the clipboard. */
const FORMAT_ICONS: Record<string, LucideIcon> = {
  FireExtinguisher,
  BriefcaseMedical,
  HardHat,
  Building2,
  Forklift,
  ShieldCheck,
  House,
  Leaf,
  Droplets,
  SprayCan,
  Toilet,
  Bug,
  Recycle,
  Biohazard,
  Boxes,
  ChartPie,
};

export function formatIcon(name: string | null | undefined): LucideIcon {
  return (name && FORMAT_ICONS[name]) || ClipboardList;
}

export const formatsPath = (area: string) => `/${area}/${FORMATS_SEGMENT}`;
export const formatPath = (area: string, slug: string) => `${formatsPath(area)}/${slug}`;
export const inspectionPath = (area: string, id: string) =>
  `${formatsPath(area)}/${ALL_INSPECTIONS_SEGMENT}/${id}`;

/** «Consecutivo P.26.F.01 · Versión 03 · 09/09/2026». */
export function versionLine(code: string, version: string, issuedOn: string): string {
  return `Consecutivo ${code} · Versión ${version} · ${formatIso(issuedOn)}`;
}

export interface FormatCategory {
  key: string;
  label: string;
  /** The SIG processes its formats come from, once each. */
  processes: { code: string; name: string }[];
  formats: FormatSummary[];
}

/**
 * The formats by category, in the API's order. By category and not by process: «Limpieza y
 * desinfección» holds formats of two (P.32 and P.35), which may not come together in the list.
 */
export function groupFormats(formats: FormatSummary[]): FormatCategory[] {
  const categories: FormatCategory[] = [];
  for (const format of formats) {
    let category = categories.find((candidate) => candidate.key === format.category);
    if (!category) {
      category = { key: format.category, label: format.category_label, processes: [], formats: [] };
      categories.push(category);
    }
    if (!category.processes.some((process) => process.code === format.process_code)) {
      category.processes.push({ code: format.process_code, name: format.process_name });
    }
    category.formats.push(format);
  }
  return categories;
}

const percent = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

/** «87,5 %», or null when nothing applied. */
export function formatScore(score: Decimal | null | undefined): string | null {
  const value = toNumber(score);
  return value === null ? null : `${percent.format(value)} %`;
}

const dateTime = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

const monthName = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" });

/** «diciembre de 2026» for «2026-12». */
export function formatMonth(value: string): string {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return monthName.format(new Date(year, month - 1, 1));
}

export function scaleOf(definition: FormatDefinition, key: string | undefined): ScaleOption[] {
  return (key && definition.scales[key]) || [];
}

export function toneOf(options: ScaleOption[], value: AnswerValue | undefined): Tone | null {
  if (value === undefined || value === "") return null;
  return options.find((option) => option.value === String(value))?.tone ?? null;
}

export interface Tally {
  ok: number;
  bad: number;
  na: number;
}

/**
 * The compliance of what is answered so far, the way the API scores it: every choice of the
 * checklists and the tables, ok over ok plus bad; na does not count.
 */
export function tallyAnswers(definition: FormatDefinition, sections: Record<string, SectionAnswers>): Tally {
  const tally: Tally = { ok: 0, bad: 0, na: 0 };
  const add = (tone: Tone | null) => {
    if (tone) tally[tone] += 1;
  };
  for (const section of definition.sections) {
    const answers = sections[section.key];
    if (!answers) continue;
    if (section.kind === "checklist") {
      const options = scaleOf(definition, section.scale);
      for (const item of section.items) {
        if (item.type === "number") continue;
        add(toneOf(options, (answers as Record<string, ItemAnswer>)[item.key]?.value));
      }
    } else if (section.kind === "table") {
      for (const row of answers as Record<string, AnswerValue>[]) {
        for (const column of section.columns) {
          if (column.type === "choice") add(toneOf(scaleOf(definition, column.scale), row[column.key]));
        }
      }
    }
  }
  return tally;
}

/** Percentage of ok over ok plus bad, or null when nothing applies yet. */
export function tallyScore({ ok, bad }: Tally): number | null {
  return ok + bad === 0 ? null : (ok * 100) / (ok + bad);
}

/** Whether the format is answered on a scale. A weighing (P.34) is not: it has no compliance to show. */
export function hasScale(definition: FormatDefinition): boolean {
  return definition.sections.some((section) =>
    section.kind === "checklist"
      ? section.items.some((item) => item.type !== "number")
      : section.kind === "table" && section.columns.some((column) => column.type === "choice")
  );
}

/** The column the weighings of P.34 keep their kilograms in. */
const WEIGHT_KEY = "peso_kg";

/** The kilograms of a weighing's rows so far. */
export function totalWeight(definition: FormatDefinition, sections: Record<string, SectionAnswers>): number {
  let total = 0;
  for (const section of definition.sections) {
    if (section.kind !== "table" || !section.columns.some((column) => column.key === WEIGHT_KEY)) continue;
    for (const row of (sections[section.key] ?? []) as TableAnswers) {
      const weight = Number(String(row[WEIGHT_KEY] ?? 0).replace(",", "."));
      if (Number.isFinite(weight)) total += weight;
    }
  }
  return total;
}

const kilograms = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/** «1.234,5 kg». */
export function formatKg(value: Decimal | null | undefined): string {
  return `${kilograms.format(toNumber(value) ?? 0)} kg`;
}

/** The value as a person reads it: a scale's label, a date, a month. */
export function displayValue(
  definition: FormatDefinition,
  spec: { type: string; scale?: string },
  value: AnswerValue | undefined
): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (spec.type === "choice") {
    const option = scaleOf(definition, spec.scale).find((candidate) => candidate.value === String(value));
    return option ? option.label : String(value);
  }
  if (spec.type === "date" && typeof value === "string") return formatIso(value);
  if (spec.type === "month" && typeof value === "string") return formatMonth(value);
  if (typeof value === "number") return new Intl.NumberFormat("es-CO").format(value);
  return String(value);
}
