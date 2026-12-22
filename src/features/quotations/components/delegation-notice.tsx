"use client";

import { Lock } from "lucide-react";

/**
 * A replacement whose delegation ended opens what they made as read-only (`can_edit: false`); it
 * passed to the salesperson it was made for. The API says so in `read_only_reason`, shown as is,
 * so nobody wonders why the buttons are gone.
 */
export function DelegationEndedNotice({ reason }: { reason: string | null | undefined }) {
  if (!reason) return null;
  return (
    <p role="note" className="flex items-start gap-2 rounded-lg bg-canvas-subtle px-4 py-3 text-sm">
      <Lock className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
      <span>{reason}</span>
    </p>
  );
}
