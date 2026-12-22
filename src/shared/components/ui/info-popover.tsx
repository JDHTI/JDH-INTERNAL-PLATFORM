"use client";

import { Popover } from "@base-ui/react/popover";
import { Info } from "lucide-react";

import { cn } from "@/shared/lib/utils";

/**
 * Secondary facts kept out of the way: hovering the trigger shows them, and a
 * click or a tap opens them too, so keyboard and touch reach what a `title`
 * attribute would hide from them.
 */
export function InfoPopover({
  label,
  title,
  children,
  className,
  iconOnly = false,
}: {
  /** Visible text of the trigger, also its accessible name. */
  label: string;
  title?: string;
  children: React.ReactNode;
  className?: string;
  /** Only the icon shows, beside a heading; `label` stays its accessible name. */
  iconOnly?: boolean;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm text-[13px] text-text-secondary",
          "hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          iconOnly ? "size-6 justify-center max-md:size-11" : "underline decoration-dotted underline-offset-4 max-md:min-h-11",
          className
        )}
      >
        <Info className={iconOnly ? "size-4 shrink-0" : "size-3.5 shrink-0"} aria-hidden="true" />
        {iconOnly ? <span className="sr-only">{label}</span> : label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-50">
          {/* A long text scrolls inside instead of running off a short screen. */}
          <Popover.Popup className="max-h-[var(--available-height)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg [scrollbar-width:thin] border border-border bg-surface-raised p-3 text-sm text-text-primary shadow-modal outline-none">
            {title && <Popover.Title className="mb-2 text-sm font-semibold">{title}</Popover.Title>}
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
