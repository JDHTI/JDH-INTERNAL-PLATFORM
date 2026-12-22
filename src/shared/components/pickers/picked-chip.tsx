import { X } from "lucide-react";

import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";

/** What a picker shows in place of its search box once something is chosen. */
export default function PickedChip({ label, selected, onClear }: { /** The picker's own label. */ label: string; selected: AutocompleteOption; onClear: () => void }) {
  return (
    <div className="flex h-9 items-center justify-between gap-2 rounded-md border border-border-control bg-canvas-subtle pl-2.5 pr-1 text-sm">
      <span className="min-w-0 truncate">
        <span className="font-medium">{selected.label}</span>
        {selected.hint && <span className="text-text-secondary"> · {selected.hint}</span>}
      </span>
      <button
        type="button"
        onClick={onClear}
        aria-label={`Quitar ${label.toLowerCase()}: ${selected.label}`}
        className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
