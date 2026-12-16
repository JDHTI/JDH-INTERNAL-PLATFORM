"use client";

import { cn } from "@/shared/lib/utils";

/**
 * One choice among a few, in a single 36 px box like the inputs beside it. Each option is a
 * pressed or unpressed button; the pressed one is filled, so the state never rests on color alone.
 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  className,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string; title?: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex h-9 items-stretch rounded-md border border-border-control p-0.5 max-md:h-11", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          title={option.title}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-sm px-2.5 text-sm font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
            "disabled:cursor-not-allowed disabled:opacity-50",
            value === option.value ? "bg-primary text-text-on-primary" : "hover:bg-canvas-subtle"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
