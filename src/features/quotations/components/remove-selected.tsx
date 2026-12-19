"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { errorMessage } from "@/shared/lib/api-client";

import { useRemoveLines } from "../hooks/use-quotations";
import { formatCount } from "../lib/format";
import { KIND_COPY } from "../lib/kind";
import type { Quotation } from "../types/quotations.types";

const references = (n: number) => (n === 1 ? "1 referencia" : `${formatCount(n)} referencias`);

/**
 * «Eliminar de la cotización (N)», beside «Agregar productos»: it shows only while references are
 * selected. Any reference goes, whatever its origin (API #173); the SIESA ones stay out after a
 * refresh until they are added again.
 */
export default function RemoveSelected({
  quotation,
  selected,
  onSelectionChange,
  disabled,
}: {
  quotation: Quotation;
  selected: Set<string>;
  onSelectionChange: (next: Set<string>) => void;
  /** Prices unsaved or another write running: the removal needs the current version. */
  disabled: boolean;
}) {
  const remove = useRemoveLines(quotation.id);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only what is still in the quotation: a selected reference may have gone since.
  const lines = quotation.lines.filter((line) => selected.has(line.sku));
  const where = KIND_COPY[quotation.kind].one;
  if (lines.length === 0 && !confirming) return null;

  const run = () => {
    setError(null);
    const skus = lines.map((line) => line.sku);
    remove.mutate(
      { version: quotation.version, skus },
      {
        onSuccess: () => {
          setConfirming(false);
          toast.success(`Se ${skus.length === 1 ? "quitó" : "quitaron"} ${references(skus.length)} de ${where}.`);
          onSelectionChange(new Set());
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <>
      <Button
        variant="danger"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        disabled={disabled || lines.length === 0 || remove.isPending}
        title={`Elimina de ${where} las referencias seleccionadas`}
        className="max-md:h-11"
      >
        <Trash2 aria-hidden="true" /> Eliminar de {where} ({formatCount(lines.length)})
      </Button>
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`¿Eliminar ${references(lines.length)} de ${where}?`}
        confirmLabel="Eliminar"
        onConfirm={run}
        isPending={remove.isPending}
        error={error}
      >
        Salen de {where} con su precio nuevo, si lo tenían. Al refrescar no vuelven; si las necesitas, agrégalas otra vez
        con «Agregar productos».
        {lines.some((line) => line.origin === "local") && " Los productos creados solo para cotizar se borran."}
      </ConfirmDeleteDialog>
    </>
  );
}
