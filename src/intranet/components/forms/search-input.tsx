"use client"

import * as React from "react"
import { Search } from "lucide-react"

import { cn } from "@/intranet/lib/utils"

export interface SearchInputProps extends Omit<
  React.ComponentProps<"input">,
  "type"
> {
  /** `light` for content surfaces; `dark` for the black header chrome. */
  variant?: "light" | "dark"
  /** Optional keyboard-shortcut hint rendered on the right (e.g. "Ctrl K"). */
  kbdHint?: string
}

/**
 * Search field with a leading magnifier icon and an optional shortcut hint.
 * `light` (44px) is for content surfaces (directory, etc.); `dark` (44px too)
 * is the global search in the black header: a 12% white fill and a white
 * magnifier so it reads as the bar's main control, ink again while typing.
 * Placeholder (64% white) on that fill: 5.9:1.
 */
export function SearchInput({
  variant = "light",
  kbdHint,
  className,
  ...props
}: SearchInputProps) {
  const isDark = variant === "dark"

  return (
    <div className="relative w-full">
      <Search
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2",
          isDark ? "text-[var(--color-on-ink)]" : "text-muted-foreground"
        )}
      />
      <input
        type="search"
        className={cn(
          "block w-full rounded-lg pl-10 text-sm transition-colors outline-none [&::-webkit-search-cancel-button]:appearance-none",
          // pr-20 deja sitio a una pista como «Ctrl K», más ancha que «⌘K».
          kbdHint ? "pr-20" : "pr-3",
          isDark
            ? "h-11 border border-[var(--overlay-on-dark-16)] bg-[var(--overlay-on-dark-12)] text-[var(--color-on-ink)] placeholder:text-[var(--color-on-ink-muted)] hover:border-[var(--overlay-on-dark-38)] focus-visible:border-[var(--color-on-ink)] focus-visible:bg-[var(--color-ink)]"
            : "h-11 border border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          className
        )}
        {...props}
      />
      {kbdHint ? (
        <kbd
          className={cn(
            "pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border px-1.5 py-0.5 font-mono text-[0.6875rem] leading-none",
            isDark
              ? "border-[var(--color-ink-border)] text-[var(--color-on-ink-muted)]"
              : "border-border text-muted-foreground"
          )}
        >
          {kbdHint}
        </kbd>
      ) : null}
    </div>
  )
}
