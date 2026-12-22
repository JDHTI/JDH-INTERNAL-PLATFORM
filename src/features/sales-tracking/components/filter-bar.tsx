"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ArrowLeft, Eraser, ListFilter, Search, X } from "lucide-react";

import { formatPesos } from "@/features/commercial-budget/lib/format";
import type { Period } from "@/features/commercial-budget/types/commercial-budget.types";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { OPTIONS_LIMIT, useFieldValues, useValueNames } from "../hooks/use-sales-tracking";
import { groupFields, valueName } from "../lib/fields";
import type { TrackingField, TrackingFilters } from "../types/sales-tracking.types";

/** Value → name, by field: what was picked here, so a chip does not ask again. */
type Names = Record<string, Record<string, string>>;

/** The filters in use as chips, each opening its own values, and a button to add another field. */
export default function FilterBar({
  period,
  fields,
  filters,
  onChange,
}: {
  period: Period;
  fields: TrackingField[];
  filters: TrackingFilters;
  onChange: (filters: TrackingFilters) => void;
}) {
  const [names, setNames] = useState<Names>({});
  const active = fields.filter((field) => (filters[field.key]?.length ?? 0) > 0);

  const apply = (field: string, picked: Map<string, string>) => {
    setNames((current) => ({ ...current, [field]: { ...current[field], ...Object.fromEntries(picked) } }));
    const next = { ...filters };
    if (picked.size === 0) delete next[field];
    else next[field] = [...picked.keys()];
    onChange(next);
  };

  return (
    <div role="group" aria-label="Filtros" className="flex flex-wrap items-center gap-2">
      <AddFilter period={period} fields={fields.filter((field) => !active.includes(field))} filters={filters} onApply={apply} />
      {active.map((field) => (
        <FilterChip key={field.key} period={period} field={field} filters={filters} names={names[field.key] ?? {}} onApply={apply} />
      ))}
      {active.length > 0 && (
        <Button variant="ghost" onClick={() => onChange({})} className="max-md:h-11">
          <Eraser aria-hidden="true" /> Limpiar filtros
        </Button>
      )}
      {active.length === 0 && <span className="text-[13px] text-text-secondary">Sin filtros: toda la venta de tu alcance.</span>}
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <Popover.Portal>
      <Popover.Positioner side="bottom" align="start" sideOffset={4} className="z-50">
        <Popover.Popup className="w-80 max-w-[calc(100vw-2rem)] rounded-md border border-border-control bg-surface-raised p-1 text-sm text-text-primary shadow-lg outline-none">
          {children}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  );
}

/** The field first, then its values, in the same panel. */
function AddFilter({
  period,
  fields,
  filters,
  onApply,
}: {
  period: Period;
  fields: TrackingField[];
  filters: TrackingFilters;
  onApply: (field: string, picked: Map<string, string>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [field, setField] = useState<TrackingField | null>(null);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setField(null);
      }}
    >
      <Popover.Trigger disabled={fields.length === 0} className={cn(buttonVariants({ variant: "outline" }), "max-md:h-11")}>
        <ListFilter aria-hidden="true" /> Agregar filtro
      </Popover.Trigger>
      <Panel>
        {field === null ? (
          <div className="max-h-80 overflow-y-auto">
            {groupFields(fields).map(([group, items]) => (
              <div key={group} role="group" aria-label={group}>
                <p className="px-2 pt-1.5 pb-1 text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">{group}</p>
                {items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setField(item)}
                    className="flex min-h-8 w-full items-center rounded-sm px-2 text-left hover:bg-canvas-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <ValuePicker
            period={period}
            field={field}
            filters={filters}
            initial={new Map()}
            onBack={() => setField(null)}
            onApply={(picked) => {
              setOpen(false);
              onApply(field.key, picked);
            }}
          />
        )}
      </Panel>
    </Popover.Root>
  );
}

function FilterChip({
  period,
  field,
  filters,
  names,
  onApply,
}: {
  period: Period;
  field: TrackingField;
  filters: TrackingFilters;
  names: Record<string, string>;
  onApply: (field: string, picked: Map<string, string>) => void;
}) {
  const [open, setOpen] = useState(false);
  const values = filters[field.key];
  // Only a link's values arrive without a name.
  const asked = useValueNames(period, field.key, values.filter((value) => !(value in names)));
  const picked = new Map(values.map((value) => [value, valueName(value, names[value] ?? asked.data?.[value])]));
  const all = [...picked.values()];
  const text = all.length === 1 ? all[0] : `${all.length} elegidos`;

  return (
    <span className="inline-flex max-w-full items-stretch rounded-md border border-primary">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          title={all.join(", ")}
          className="flex min-h-8 max-w-72 min-w-0 items-center gap-1 rounded-l-md px-2.5 text-sm hover:bg-canvas-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:min-h-11"
        >
          <span className="shrink-0 text-text-secondary">{field.label}:</span>
          <span className="truncate font-medium">{text}</span>
        </Popover.Trigger>
        <Panel>
          <ValuePicker
            period={period}
            field={field}
            filters={filters}
            initial={picked}
            onApply={(next) => {
              setOpen(false);
              onApply(field.key, next);
            }}
          />
        </Panel>
      </Popover.Root>
      <button
        type="button"
        onClick={() => onApply(field.key, new Map())}
        aria-label={`Quitar el filtro de ${field.label}`}
        className="flex w-8 shrink-0 items-center justify-center rounded-r-md border-l border-border text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:w-11"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </span>
  );
}

/**
 * The values of one field, the ones that sold most first, with a search on the server. The ticks
 * wait for «Aplicar»: every change reads the month again, and that can take a couple of seconds.
 */
function ValuePicker({
  period,
  field,
  filters,
  initial,
  onBack,
  onApply,
}: {
  period: Period;
  field: TrackingField;
  filters: TrackingFilters;
  initial: Map<string, string>;
  onBack?: () => void;
  onApply: (picked: Map<string, string>) => void;
}) {
  const [picked, setPicked] = useState(initial);
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim());
  const options = useFieldValues(period, field.key, q, filters);
  const found = options.data ?? [];
  // What was already chosen stays at the top, also when it is not among the largest.
  const kept = q === "" ? [...initial].filter(([value]) => !found.some((option) => option.value === value)) : [];
  const same = picked.size === initial.size && [...picked.keys()].every((value) => initial.has(value));

  const toggle = (value: string, label: string) =>
    setPicked((current) => {
      const next = new Map(current);
      if (!next.delete(value)) next.set(value, label);
      return next;
    });

  return (
    <div role="group" aria-label={`Valores de ${field.label}`}>
      <div className="flex items-center gap-1 px-1 pt-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Elegir otro campo"
            className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-11"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
        )}
        <Popover.Title className="px-1 text-sm font-semibold">{field.label}</Popover.Title>
      </div>
      <div className="relative p-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
        <Input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Buscar por nombre o código"
          aria-label={`Buscar en ${field.label}`}
          autoFocus
          className="h-8 pl-8 max-md:h-11"
        />
      </div>
      {options.isPending ? (
        <div className="space-y-1 p-1" aria-busy="true" aria-label="Cargando los valores">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-7 animate-pulse rounded-sm bg-canvas-subtle" />
          ))}
        </div>
      ) : options.isError ? (
        <p role="alert" className="px-2 py-2 text-danger">
          {errorMessage(options.error)}{" "}
          <button type="button" className="underline" onClick={() => options.refetch()}>
            Reintentar
          </button>
        </p>
      ) : (
        <ul className={cn("max-h-64 overflow-y-auto", options.isPlaceholderData && "opacity-60")}>
          {kept.map(([value, label]) => (
            <Choice key={value} label={label} checked={picked.has(value)} onToggle={() => toggle(value, label)} />
          ))}
          {found.map((option) => {
            const label = valueName(option.value, option.label);
            return (
              <Choice
                key={option.value}
                label={label}
                net={formatPesos(option.net)}
                checked={picked.has(option.value)}
                onToggle={() => toggle(option.value, label)}
              />
            );
          })}
          {found.length === 0 && kept.length === 0 && (
            <li className="px-2 py-2 text-text-secondary">{q === "" ? "No hay valores con venta bajo los demás filtros." : `Nada coincide con «${q}».`}</li>
          )}
        </ul>
      )}
      {found.length >= OPTIONS_LIMIT && (
        <p className="px-2 pt-1 text-xs text-text-secondary">Se ven los {OPTIONS_LIMIT} que más vendieron. Busca para encontrar otro.</p>
      )}
      <div className="mt-1 flex items-center justify-between gap-2 border-t border-border px-1 pt-1.5 pb-0.5">
        <span className="px-1 text-[13px] text-text-secondary tabular-nums" aria-live="polite">
          {picked.size === 0 ? "Ninguno elegido" : `${picked.size} ${picked.size === 1 ? "elegido" : "elegidos"}`}
        </span>
        <Button size="sm" onClick={() => onApply(picked)} disabled={same} className="max-md:h-11">
          Aplicar
        </Button>
      </div>
    </div>
  );
}

function Choice({ label, net, checked, onToggle }: { label: string; net?: string; checked: boolean; onToggle: () => void }) {
  return (
    <li>
      <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 hover:bg-canvas-subtle max-md:min-h-11">
        <input type="checkbox" checked={checked} onChange={onToggle} className="size-4 shrink-0 accent-[var(--primary)]" />
        <span className="min-w-0 flex-1 truncate" title={label}>
          {label}
        </span>
        {net && <span className="shrink-0 text-xs text-text-secondary tabular-nums">{net}</span>}
      </label>
    </li>
  );
}
