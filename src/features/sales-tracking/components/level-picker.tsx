"use client";

import { Fragment } from "react";
import { ChevronDown, ChevronRight, Plus, X } from "lucide-react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Menu, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator } from "@/shared/components/ui/menu";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { cn } from "@/shared/lib/utils";

import { DEFAULT_LEVELS, MAX_LEVELS } from "../hooks/use-tracking-view";
import { groupFields } from "../lib/fields";
import type { TrackingField } from "../types/sales-tracking.types";

/** The two questions people start from: what each supplier sells, and what each customer buys. */
const SHORTCUTS = [
  { label: "Por proveedor", levels: DEFAULT_LEVELS },
  { label: "Por cliente", levels: ["cliente", "sucursal", "proveedor"] },
];

/**
 * How the sale is broken down: one to three fields, in order. A field already in another level
 * trades places with it, so no field is ever twice.
 */
export default function LevelPicker({
  fields,
  levels,
  onChange,
}: {
  fields: TrackingField[];
  levels: string[];
  onChange: (levels: string[]) => void;
}) {
  const labels = new Map(fields.map((field) => [field.key, field.label]));
  const nameOf = (key: string) => labels.get(key) ?? key;

  const choose = (index: number, field: string) => {
    const next = [...levels];
    const other = next.indexOf(field);
    if (other !== -1 && index < next.length) next[other] = next[index];
    next[index] = field;
    onChange(next);
  };
  const shortcuts = SHORTCUTS.filter((item) => item.levels.every((level) => labels.has(level)));

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div role="group" aria-label="Niveles de la tabla" className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[13px] text-text-secondary">Ver por</span>
        {levels.map((level, index) => (
          <Fragment key={level}>
            {index > 0 && <ChevronRight className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />}
            <Menu
              trigger={
                <>
                  <span className="truncate">{nameOf(level)}</span>
                  <ChevronDown className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
                </>
              }
              triggerLabel={`Nivel ${index + 1}: ${nameOf(level)}. Cambiar`}
              triggerClassName={cn(buttonVariants({ variant: "outline" }), "max-w-56 font-medium max-md:h-11")}
            >
              <FieldChoices fields={fields} value={level} label={`Campo del nivel ${index + 1}`} onChoose={(field) => choose(index, field)} />
              {levels.length > 1 && (
                <>
                  <MenuSeparator />
                  <MenuItem onClick={() => onChange(levels.filter((item) => item !== level))}>
                    <X aria-hidden="true" /> Quitar este nivel
                  </MenuItem>
                </>
              )}
            </Menu>
          </Fragment>
        ))}
        {levels.length < MAX_LEVELS && (
          <Menu
            trigger={
              <>
                <Plus aria-hidden="true" /> Nivel
              </>
            }
            triggerLabel="Agregar un nivel"
            triggerClassName={cn(buttonVariants({ variant: "ghost" }), "max-md:h-11")}
          >
            <FieldChoices
              fields={fields.filter((field) => !levels.includes(field.key))}
              value=""
              label="Campo del nivel nuevo"
              onChoose={(field) => choose(levels.length, field)}
            />
          </Menu>
        )}
      </div>
      <div role="group" aria-label="Atajos de niveles" className="flex flex-wrap items-center gap-1.5">
        {shortcuts.map((item) => (
          <ToggleChip
            key={item.label}
            active={item.levels.join() === levels.join()}
            onClick={() => onChange(item.levels)}
            title={item.levels.map(nameOf).join(" › ")}
          >
            {item.label}
          </ToggleChip>
        ))}
      </div>
    </div>
  );
}

function FieldChoices({
  fields,
  value,
  label,
  onChoose,
}: {
  fields: TrackingField[];
  value: string;
  label: string;
  onChoose: (field: string) => void;
}) {
  return (
    <MenuRadioGroup value={value} label={label} onValueChange={onChoose}>
      {groupFields(fields).map(([group, items]) => (
        <div key={group}>
          <MenuLabel>{group}</MenuLabel>
          {items.map((field) => (
            <MenuRadioItem key={field.key} value={field.key}>
              {field.label}
            </MenuRadioItem>
          ))}
        </div>
      ))}
    </MenuRadioGroup>
  );
}
