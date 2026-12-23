"use client";

import { Textarea } from "@/shared/components/ui/field";
import { parseReferenceText } from "@/shared/lib/references";
import { cn } from "@/shared/lib/utils";

const count = new Intl.NumberFormat("es-CO");

/**
 * A box for many references: typed, or pasted as a column from Excel. Under it, how many were
 * read and how many came repeated. The text stays the caller's; `parseReferenceText` reads it.
 */
export default function ReferencesField({
  id,
  label,
  info,
  value,
  onChange,
  emptyHint,
  error,
  className,
}: {
  id: string;
  label: string;
  /** An `InfoPopover` beside the label. */
  info?: React.ReactNode;
  value: string;
  onChange: (text: string) => void;
  /** What the line under the box says while it is empty. */
  emptyHint?: string;
  error?: string | null;
  /** The box's own height. */
  className?: string;
}) {
  const { skus, repeated } = parseReferenceText(value);
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="block text-[13px] font-medium">{label}</label>
        {info && <span className="-my-1 max-md:-my-3">{info}</span>}
      </div>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Pega una columna de Excel o separa por comas"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-count`}
        className={cn("font-mono", className)}
        spellCheck={false}
      />
      {error && <p id={`${id}-error`} className="text-[13px] text-danger">{error}</p>}
      <p id={`${id}-count`} className="text-[13px] text-text-secondary" aria-live="polite">
        {skus.length === 0
          ? emptyHint
          : `${skus.length === 1 ? "Se detectó 1 referencia" : `Se detectaron ${count.format(skus.length)} referencias`}${
              repeated === 1
                ? " (1 repetida se cuenta una vez)"
                : repeated > 1
                  ? ` (${count.format(repeated)} repetidas se cuentan una vez)`
                  : ""
            }.`}
      </p>
    </div>
  );
}
