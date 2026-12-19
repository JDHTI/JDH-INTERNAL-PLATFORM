"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";

import { cn } from "@/shared/lib/utils";

/**
 * Modal per docs/DESIGN.md §7.4, on Base UI for the focus trap, Escape and
 * focus return. A form modal passes `isForm`: it never closes on an outside
 * click, because losing a half-filled form to a stray click is unacceptable.
 * Confirmations may.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  isForm = false,
  wide = false,
  extraWide = false,
  narrow = false,
  pinned = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  isForm?: boolean;
  /** For content that needs room, such as a file preview. */
  wide?: boolean;
  /** Wider still, for lists whose rows must read whole (product descriptions). */
  extraWide?: boolean;
  /** A form with little in it (one file, a few counts): confirmation width, form behavior. */
  narrow?: boolean;
  /**
   * The title stays put and the children fill the rest: they lay out a `DialogBody` (the one
   * part that scrolls) and a `DialogPinnedFooter`, so a short screen gets a single scroll.
   */
  pinned?: boolean;
  children: React.ReactNode;
}) {
  const header = (
    <div className={cn("flex items-start gap-3", pinned ? "shrink-0 px-6 pt-6 pb-3" : "mb-4")}>
      <div className="min-w-0 flex-1 space-y-1">
        <BaseDialog.Title className="text-xl font-semibold tracking-tight">{title}</BaseDialog.Title>
        {description && (
          <BaseDialog.Description className="text-sm text-text-secondary">{description}</BaseDialog.Description>
        )}
      </div>
      <BaseDialog.Close
        aria-label="Cerrar"
        className={cn(
          "-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary",
          "transition-colors duration-150 hover:bg-canvas-subtle hover:text-text-primary",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        )}
      >
        <X className="size-4" aria-hidden="true" />
      </BaseDialog.Close>
    </div>
  );
  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
      disablePointerDismissal={isForm}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-backdrop transition-opacity duration-300",
            "data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
          )}
        />
        {/* The popup clips to its rounded corners; the inner box scrolls, so the
            scrollbar stays inside the frame, clear of the corners. */}
        <BaseDialog.Popup
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden",
            "rounded-xl border border-border bg-surface text-text-primary shadow-modal",
            "transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
            "data-[ending-style]:opacity-0 data-[starting-style]:translate-y-[calc(-50%+8px)] data-[starting-style]:opacity-0",
            "outline-none",
            extraWide ? "max-w-6xl" : wide ? "max-w-4xl" : isForm && !narrow ? "max-w-2xl" : "max-w-md"
          )}
        >
          {pinned ? (
            <>
              {header}
              <div className="flex min-h-0 flex-1 flex-col">{children}</div>
            </>
          ) : (
            <div className="my-3 min-h-0 overflow-y-auto overscroll-contain px-6 py-3 [scrollbar-width:thin]">
              {header}
              {children}
            </div>
          )}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

/**
 * Right-aligned on desktop: cancel, then confirm. Stacked in reverse on
 * mobile so the main action sits at the bottom, under the thumb.
 */
export function DialogFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
      {children}
    </div>
  );
}

/** A `pinned` dialog's content: the one part that scrolls, between the title and the buttons. */
export function DialogBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-2 [scrollbar-width:thin]", className)}>
      {children}
    </div>
  );
}

/** A `pinned` dialog's buttons: always in view under the body, laid out like `DialogFooter`. */
export function DialogPinnedFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
      {children}
    </div>
  );
}

/** Server `detail` shown inside the dialog that caused it. */
export function DialogError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-4 rounded-md bg-danger-surface px-3 py-2 text-sm text-danger"
    >
      {message}
    </p>
  );
}
