"use client";

import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { errorMessage } from "@/shared/lib/api-client";

import { useActivateMarginRules, useRecompute } from "../hooks/use-margin-rules";
import { formatCount, recomputeMessage } from "../lib/format";

/**
 * Turning the rules on writes every product's margin. Before confirming, a recompute with the
 * rules still off (it writes nothing) says how many products change and how many are left
 * without a margin because their supplier has none.
 */
export default function ActivateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const activate = useActivateMarginRules();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !activate.isPending && onClose()}
      title="¿Activar las reglas de margen?"
      description="Desde ese momento el margen de cada producto sale de su proveedor y de las excepciones, y lo usan el Cotizador, las listas, el Validador de pedidos y los apoyos."
    >
      {open && <Confirm activate={activate} onClose={onClose} />}
    </Dialog>
  );
}

function Confirm({ activate, onClose }: { activate: ReturnType<typeof useActivateMarginRules>; onClose: () => void }) {
  const preview = useRecompute();
  const { mutate } = preview;
  useEffect(() => {
    mutate();
  }, [mutate]);
  const report = preview.data;

  return (
    <div className="space-y-4">
      {preview.isPending ? (
        <div className="h-16 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Calculando cuántos productos cambian" />
      ) : preview.isError ? (
        <p role="alert" className="text-sm text-danger">
          No se pudo calcular cuántos productos cambian: {errorMessage(preview.error)}
        </p>
      ) : report ? (
        <div className="space-y-3 text-sm">
          <p>
            <span className="font-semibold tabular-nums">{formatCount(report.changed)}</span> de {formatCount(report.products)} productos
            cambiarán de margen.
          </p>
          {report.without_supplier > 0 && (
            <Alert severity="warning">
              {formatCount(report.without_supplier)} productos activos son de proveedores sin margen y quedarán sin margen. Revísalos en
              «Sin configurar» antes de activar.
            </Alert>
          )}
        </div>
      ) : null}
      <DialogError message={activate.isError ? errorMessage(activate.error) : null} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={activate.isPending}>
          Cancelar
        </Button>
        <Button
          disabled={activate.isPending || preview.isPending}
          onClick={() =>
            activate.mutate(undefined, {
              onSuccess: (done) => {
                toast.success(`Reglas activadas. ${recomputeMessage(done)}`);
                onClose();
              },
            })
          }
        >
          {activate.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Activar reglas
        </Button>
      </DialogFooter>
    </div>
  );
}
