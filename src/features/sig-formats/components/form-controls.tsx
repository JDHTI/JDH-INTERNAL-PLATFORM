"use client";

import { useRef } from "react";
import { Check } from "lucide-react";

import { Autocomplete } from "@/shared/components/ui/autocomplete";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { toIso } from "@/shared/lib/iso-date";
import { cn, foldText } from "@/shared/lib/utils";

import { formatMonth } from "../lib/format";
import type { AnswerValue, FieldSpec, ScaleOption, Tone } from "../types/sig-formats.types";

/** The colour says the tone and the check says it was picked: never colour alone (DESIGN.md §3.6). */
const TONE_PICKED: Record<Tone, string> = {
  ok: "border-success bg-success-badge text-success",
  bad: "border-danger bg-danger-badge text-danger",
  na: "border-text-primary bg-canvas-subtle text-text-primary",
};

/**
 * The answer of a scale as one large button per option (44px on the phone), coloured by its
 * tone once picked. A radio group: arrows move between the options, a second tap on the picked
 * one clears it, for an optional item answered by mistake.
 */
export function ScaleChoice({
  options,
  value,
  onChange,
  label,
  invalid,
  compact = false,
}: {
  options: ScaleOption[];
  value: AnswerValue | undefined;
  onChange: (next: string | undefined) => void;
  /** Accessible name of the group: the item or the column it answers. */
  label: string;
  invalid?: boolean;
  /** Inside a table row: shorter buttons on the desktop. */
  compact?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const picked = value === undefined ? -1 : options.findIndex((option) => option.value === String(value));

  const move = (from: number, step: number) => {
    const next = (from + step + options.length) % options.length;
    refs.current[next]?.focus();
    onChange(options[next].value);
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid || undefined}
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option, index) => {
        const isPicked = index === picked;
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={isPicked}
            // Roving focus: the picked option, or the first one, takes Tab.
            tabIndex={isPicked || (picked === -1 && index === 0) ? 0 : -1}
            onClick={() => onChange(isPicked ? undefined : option.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1);
              }
            }}
            title={option.label}
            className={cn(
              "flex min-w-0 items-center justify-center gap-1 rounded-md border font-medium",
              // In a table row four options share a narrow cell: «No cuenta» must still read whole.
              compact ? "px-1 text-xs" : "px-1.5 text-[13px]",
              "transition-colors duration-150 active:translate-y-px",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              // 44px for a finger, a tablet included; a mouse is precise, so the rows keep their density.
              compact ? "h-11 pointer-fine:h-8" : "h-11 pointer-fine:h-9",
              isPicked
                ? cn(
                    TONE_PICKED[option.tone],
                    // No room for the check in a compact cell: a double border marks the pick instead.
                    compact && "ring-1 ring-current ring-inset"
                  )
                : cn(
                    "bg-transparent text-text-primary hover:bg-canvas-subtle",
                    invalid ? "border-danger" : "border-border-control"
                  )
            )}
          >
            {isPicked && !compact && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** From a year back to two months ahead, the newest first: what a monthly sheet covers. */
function monthOptions(current: string | undefined) {
  const today = new Date();
  const values: string[] = [];
  for (let offset = 2; offset >= -12; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    values.push(toIso(date).slice(0, 7));
  }
  if (current && !values.includes(current)) values.push(current);
  return values.map((value) => ({ value, label: formatMonth(value) }));
}

/**
 * One value of the definition by its type: a header field, a table column or an item's extra
 * field. `choice` is the scale's buttons; `site` offers the active sites and takes free text.
 */
export function FieldControl({
  id,
  spec,
  value,
  onChange,
  scale,
  sites,
  invalid,
  describedBy,
}: {
  id: string;
  spec: FieldSpec;
  value: AnswerValue | undefined;
  onChange: (next: AnswerValue | undefined) => void;
  scale?: ScaleOption[];
  sites?: string[];
  invalid?: boolean;
  describedBy?: string;
}) {
  const text = value === undefined ? "" : String(value);
  const set = (next: string) => onChange(next === "" ? undefined : next);
  const common = {
    id,
    "aria-invalid": invalid || undefined,
    "aria-describedby": describedBy,
  };
  // Taller on the phone: a thumb, not a pointer.
  const tall = "max-md:h-11 max-md:text-base";

  switch (spec.type) {
    case "textarea":
      return <Textarea {...common} value={text} maxLength={4000} rows={3} onChange={(event) => set(event.target.value)} className="max-md:text-base" />;
    case "date":
      return (
        <DatePicker
          {...common}
          aria-invalid={invalid}
          value={text}
          onChange={set}
          clearable={!spec.required}
          className={tall}
        />
      );
    case "month":
      return (
        <Dropdown
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          options={monthOptions(text || undefined)}
          value={text}
          onValueChange={set}
          placeholder="Elige el mes"
          clearable={!spec.required}
          className={tall}
        />
      );
    case "time":
      // The browser's own field: the phone opens its clock and the value is already «HH:MM».
      return (
        <Input {...common} type="time" value={text} onChange={(event) => set(event.target.value)} className={cn("tabular", tall)} />
      );
    case "number":
      return (
        <Input
          {...common}
          type="text"
          inputMode="decimal"
          value={text}
          onChange={(event) => set(event.target.value.replace(spec.min !== undefined && spec.min >= 0 ? /[^\d.,]/g : /[^\d.,-]/g, ""))}
          className={cn("tabular", tall)}
        />
      );
    case "select":
      return (
        <Dropdown
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          options={(spec.options ?? []).map((option) => ({ value: option, label: option }))}
          value={text}
          onValueChange={set}
          placeholder="Elige una opción"
          clearable={!spec.required}
          className={tall}
        />
      );
    case "site": {
      const needle = foldText(text);
      const options = (sites ?? [])
        .filter((site) => needle === "" || foldText(site).includes(needle))
        .map((site) => ({ value: site, label: site }));
      return (
        <Autocomplete
          {...common}
          value={text}
          onValueChange={set}
          options={options}
          onSelect={(option) => set(option.value)}
          maxLength={150}
          inputClassName={tall}
        />
      );
    }
    case "choice":
      return (
        <ScaleChoice
          options={scale ?? []}
          value={value}
          onChange={(next) => onChange(next)}
          label={spec.label}
          invalid={invalid}
          compact
        />
      );
    default:
      return (
        <Input
          {...common}
          value={text}
          maxLength={500}
          onChange={(event) => set(event.target.value)}
          className={tall}
        />
      );
  }
}
