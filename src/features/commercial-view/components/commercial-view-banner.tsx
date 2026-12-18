"use client";

import { useEffect, useRef } from "react";
import { Eye } from "lucide-react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/api-client";

import { useCommercialViewState, useEndCommercialView } from "../hooks/use-commercial-view";

const hourFormat = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit" });

/**
 * The strip above the whole app while the commercial view is on, in the warning tone so it never
 * passes for the person's own session. Built on workspace tokens that both shells resolve: the
 * warning band over an opaque surface, the pairing recorded in docs/DESIGN.md §3.5 (4.83:1).
 */
export function CommercialViewBanner() {
  const { data, refetch } = useCommercialViewState();
  const end = useEndCommercialView();
  const active = data?.active ?? null;
  const wasActive = useRef(false);

  // The view ran out (8 h) or the person lost the permission: reload as the real user.
  useEffect(() => {
    if (active) {
      wasActive.current = true;
    } else if (wasActive.current) {
      window.location.reload();
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const wait = Math.max(new Date(active.expires_at).getTime() - Date.now(), 0) + 1000;
    const timer = window.setTimeout(() => void refetch(), wait);
    return () => window.clearTimeout(timer);
  }, [active, refetch]);

  if (!active) return null;

  return (
    <div className="shrink-0 bg-surface print:hidden">
      <div
        role="status"
        className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-warning-surface px-4 py-1.5 text-sm text-warning"
      >
        <Eye className="size-4 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          <span className="font-semibold">Viendo como {active.name ?? active.code}</span>
          {` · ${active.kind_label} ${active.code}`}
          {!active.has_user && ` · Rol: ${active.role_name}`}
          {` · Hasta las ${hourFormat.format(new Date(active.expires_at))}`}
        </p>
        <button
          type="button"
          disabled={end.isPending || end.isSuccess}
          onClick={() => end.mutate(undefined, { onError: (error) => toast.error(errorMessage(error)) })}
          className="shrink-0 rounded-sm border border-current px-2.5 py-0.5 text-xs font-semibold transition-colors hover:bg-warning-badge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warning disabled:opacity-70"
        >
          {end.isPending || end.isSuccess ? "Saliendo…" : "Salir"}
        </button>
      </div>
    </div>
  );
}
