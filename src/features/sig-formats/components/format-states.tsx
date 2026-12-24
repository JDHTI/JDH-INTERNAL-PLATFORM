"use client";

import Link from "next/link";
import { AlertCircle, FileQuestion, Lock, RotateCw } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { ApiError, errorMessage } from "@/shared/lib/api-client";

import { formatsPath } from "../lib/format";

/** The shape of a format's page while it loads: its header, then a block of rows. */
export function FormatSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando el formato">
      <div className="space-y-2">
        <div className="h-7 w-64 max-w-full animate-pulse rounded-md bg-canvas-subtle" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-canvas-subtle" />
      </div>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="h-16 animate-pulse rounded-lg bg-canvas-subtle" />
      ))}
    </div>
  );
}

/** A format or an inspection that did not load: missing (404) or failed, with the way out. */
export function FormatError({
  error,
  onRetry,
  area,
  missingTitle = "Este formato no existe o ya no está activo",
}: {
  error: Error;
  onRetry: () => void;
  area: string;
  missingTitle?: string;
}) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <StatePanel
        icon={FileQuestion}
        title={missingTitle}
        action={
          <Link href={formatsPath(area)} className={buttonVariants({ variant: "outline" })}>
            Ver los formatos
          </Link>
        }
      >
        Revisa el enlace, o elige el formato en el menú.
      </StatePanel>
    );
  }
  if (error instanceof ApiError && error.status === 403) {
    return (
      <StatePanel icon={Lock} title="No tienes acceso a los formatos de esta área">
        Pídele al líder del área el permiso de Formatos.
      </StatePanel>
    );
  }
  return (
    <StatePanel
      icon={AlertCircle}
      tone="danger"
      title="No se pudo cargar"
      action={
        <Button variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden="true" />
          Reintentar
        </Button>
      }
    >
      {errorMessage(error)}
    </StatePanel>
  );
}
