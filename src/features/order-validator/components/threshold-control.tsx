"use client";

import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Segmented } from "@/shared/components/ui/segmented";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useSetMarginThreshold } from "../hooks/use-order-validator";
import { SCOPE_EXPLANATION, SCOPE_OPTIONS, THRESHOLD_MAX, THRESHOLD_MIN, formatThreshold, parseThresholdPoints, scopeOf } from "../lib/format";
import type { ThresholdScope, ValidationBatch } from "../types/order-validator.types";

const SCOPE_WORDS: Record<ThresholdScope, string> = { pedido: "por pedido", item: "por ítem" };

/**
 * The margin threshold of a file and where it acts (the order or each line, one or the other,
 * API #207), in the search bar's row. Managers type points (0 to 20) and pick the scope: while
 * either differs from the saved one the list below already shows what it would do (the screen
 * asks the API to try it without saving), and "Aplicar" saves both, recalculates which orders
 * it releases (the lines are not validated again, manual approvals stay) and reloads the counts.
 * Everyone else sees the threshold in force, read only.
 */
export default function ThresholdControl({
  batch,
  canManage,
  value,
  onChange,
  scope,
  onScopeChange,
  previewing,
}: {
  batch: ValidationBatch;
  canManage: boolean;
  /** What is typed; the screen owns it so it can try the number on the list. */
  value: string;
  onChange: (text: string) => void;
  /** The scope picked and not saved yet; null is the saved one. */
  scope: ThresholdScope | null;
  onScopeChange: (scope: ThresholdScope | null) => void;
  /** The list below is showing an unsaved threshold or scope. */
  previewing: boolean;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const save = useSetMarginThreshold();
  const saved = scopeOf(batch);
  const current = scope ?? saved;

  if (!canManage) {
    return (
      <p className="text-sm lg:pb-2" title={SCOPE_EXPLANATION[saved]}>
        <span className="text-text-secondary">Umbral de margen: </span>
        <span className="font-medium tabular-nums">{formatThreshold(batch.margin_threshold_points)}</span>{" "}
        <span className="text-text-secondary">{SCOPE_WORDS[saved]}</span>
      </p>
    );
  }

  const apply = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseThresholdPoints(value);
    // Only the scope changed: it is saved with the points in force.
    const points = parsed === null && current !== saved ? String(Number(batch.margin_threshold_points)) : parsed;
    if (points === null || points === "invalid") {
      setError(`Escribe un número entre ${THRESHOLD_MIN} y ${THRESHOLD_MAX} puntos.`);
      return;
    }
    setError(null);
    save.mutate(
      { id: batch.id, thresholdPoints: Number(points), scope: current },
      {
        onSuccess: (updated) => {
          onChange("");
          onScopeChange(null);
          toast.success(
            `Umbral de ${formatThreshold(updated.margin_threshold_points)} ${SCOPE_WORDS[scopeOf(updated)]}: ${updated.ready_order_count} de ${updated.order_count} pedidos listos.`
          );
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  // The labels sit above; below them the box, the scope, the button right against them and what
  // is in use, the preview notice or any error in the same spot after them. The row is one box
  // tall, so it lines up with the search box beside it.
  return (
    <form onSubmit={apply} noValidate className="space-y-1">
      <div className="flex gap-x-1">
        <label htmlFor={id} className="block w-28 text-[13px] font-medium" title={SCOPE_EXPLANATION[current]}>
          Umbral (pts)
        </label>
        <span aria-hidden="true" className="block text-[13px] font-medium" title={SCOPE_EXPLANATION[current]}>
          Aplicar a
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        <Input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(event) => {
            setError(null);
            onChange(event.target.value);
          }}
          placeholder={String(Number(batch.margin_threshold_points)).replace(".", ",")}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-state`}
          className="w-28"
        />
        <Segmented
          label="Aplicar el umbral a"
          value={current}
          options={SCOPE_OPTIONS}
          onChange={(next) => {
            setError(null);
            onScopeChange(next === saved ? null : next);
          }}
          disabled={save.isPending}
        />
        {/* The filled button: dark on the light theme, light on the dark one (the primary tokens). */}
        <Button type="submit" variant="primary" disabled={save.isPending} className="ml-1">
          {save.isPending ? "Aplicando…" : "Aplicar"}
        </Button>
        <p
          id={`${id}-state`}
          role={error ? "alert" : undefined}
          aria-live={error ? undefined : "polite"}
          className={cn("ml-2 text-[13px]", error ? "text-danger" : "text-text-secondary")}
        >
          {error ?? (
            <>
              En uso:{" "}
              <span className="font-medium tabular-nums text-text-primary">
                {formatThreshold(batch.margin_threshold_points)} {SCOPE_WORDS[saved]}
              </span>
              {previewing && <span className="text-warning"> · Vista previa sin guardar</span>}
            </>
          )}
        </p>
      </div>
    </form>
  );
}
