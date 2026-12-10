"use client";

import { useState } from "react";
import { ChevronDown, Info } from "lucide-react";

import { cn } from "@/shared/lib/utils";

import type { FormatDefinition } from "../types/sig-formats.types";

/**
 * The sheet's instructions in one line, and its notes (what FM and DM mean, who verifies) folded
 * under it: read once, then out of the way.
 */
export function FormatHelp({ definition }: { definition: FormatDefinition }) {
  const [open, setOpen] = useState(false);
  const notes = definition.notes ?? [];
  if (!definition.instructions && notes.length === 0) return null;

  return (
    <div className="flex gap-2.5 rounded-lg bg-canvas-subtle p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
      <div className="min-w-0 space-y-2">
        {definition.instructions && <p>{definition.instructions}</p>}
        {notes.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="flex min-h-11 items-center gap-1 rounded-sm text-[13px] font-medium text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-0"
            >
              {open ? "Ocultar las notas del formato" : `Notas del formato (${notes.length})`}
              <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>
            {open && (
              <ul className="list-disc space-y-1 pl-5 text-[13px] text-text-secondary">
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
