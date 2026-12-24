"use client";

import { cn } from "@/shared/lib/utils";

/** One of a customer's several lists, when the API asks which one to update (422 `elige_lista`). */
export default function ListChoice({
  lists,
  detail,
  value,
  onChange,
}: {
  lists: string[];
  /** The API's words for why one has to be chosen. */
  detail: string;
  value: string;
  onChange: (list: string) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Lista a actualizar</legend>
      <p role="status" className="text-[13px] text-warning">{detail}</p>
      <div role="radiogroup" aria-label="Lista a actualizar" className="flex flex-wrap gap-2">
        {lists.map((code) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={value === code}
            onClick={() => onChange(code)}
            className={cn(
              "min-h-8 rounded-md border px-3 font-mono text-sm font-semibold max-md:min-h-11",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              value === code ? "border-primary bg-primary-subtle" : "border-border-control bg-surface hover:bg-canvas-subtle"
            )}
          >
            Lista {code}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
