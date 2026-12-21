"use client";

import { Lock } from "lucide-react";

import { useSession } from "@/features/session/hooks/use-session";

import { delegatedFromText } from "../lib/delegation";
import { KIND_COPY } from "../lib/kind";
import type { Quotation } from "../types/quotations.types";

/**
 * A replacement whose delegation ended opens what they made as read-only (`can_edit: false`); it
 * passed to the salesperson it was made for. Said in the API's own words, so nobody wonders why
 * the buttons are gone. Only for whoever made it: the owner and their coordinator still edit it,
 * and a team leader who only reads it has nothing to be told.
 */
export function DelegationEndedNotice({ quotation }: { quotation: Quotation }) {
  const { data: user } = useSession();
  const owners = quotation.delegated_from ?? [];
  const madeByMe = user?.email !== undefined && user.email.toLowerCase() === quotation.created_by.toLowerCase();
  if (quotation.can_edit !== false || owners.length === 0 || !madeByMe) return null;
  const noun = KIND_COPY[quotation.kind].one;
  return (
    <p role="note" className="flex items-start gap-2 rounded-lg bg-canvas-subtle px-4 py-3 text-sm">
      <Lock className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
      <span>
        La delegación terminó: {noun} pasó a {delegatedFromText(owners)}. Puedes verla, pero ya no editarla.
      </span>
    </p>
  );
}
