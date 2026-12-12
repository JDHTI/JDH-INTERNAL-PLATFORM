"use client";

import { useState } from "react";
import { ChevronDown, Eye, Loader2 } from "lucide-react";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Textarea } from "@/shared/components/ui/textarea";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useHiddenRep } from "../hooks/use-commercial-budget";
import { formatMoment, formatPesos } from "../lib/format";
import type { BudgetBoard, RepRow } from "../types/commercial-budget.types";

const NOTE_LIMIT = 500;

/** «Ocultar»: a short confirmation with an optional note. The list is the same every month. */
export function HideRepDialog({ row, onClose }: { row: RepRow | null; onClose: () => void }) {
  const action = useHiddenRep();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const name = row ? (row.name ?? row.salesperson_code) : "";

  const close = () => {
    if (action.isPending) return;
    setNote("");
    setError(null);
    onClose();
  };

  const confirm = () => {
    if (!row) return;
    setError(null);
    action.mutate(
      { action: "hide", code: row.salesperson_code, note },
      { onSuccess: close, onError: (failure) => setError(errorMessage(failure)) }
    );
  };

  return (
    <Dialog
      open={row !== null}
      onOpenChange={(open) => !open && close()}
      title={`¿Ocultar a ${name}?`}
      description="Sale de la tabla en todos los meses y para todos. Si vuelve a vender o recibe presupuesto, reaparece y cuenta en los totales."
    >
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Nota (opcional)</span>
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, NOTE_LIMIT))}
          rows={2}
          placeholder="Por qué se oculta"
          maxLength={NOTE_LIMIT}
        />
      </label>
      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={close} disabled={action.isPending}>
          Cancelar
        </Button>
        <Button onClick={confirm} disabled={action.isPending}>
          {action.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Ocultar
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/**
 * «Ocultos (N)» under the table: the hidden reps with no movement (`hidden_rows`) and the hidden
 * ones that moved this month (in `rows`, counted in the budget). Everyone with access sees it;
 * «Mostrar» only whoever manages the budget, in an open month.
 */
export function HiddenReps({ board, canManage }: { board: BudgetBoard; canManage: boolean }) {
  const [open, setOpen] = useState(false);
  const moved = board.rows.filter((row) => row.hidden);
  const list = [...moved, ...(board.hidden_rows ?? [])];
  if (list.length === 0) return null;

  return (
    <section aria-labelledby="hidden-reps-title" className="rounded-lg border border-border bg-surface">
      <h2 id="hidden-reps-title" className="text-sm font-semibold">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="hidden-reps-list"
          className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
        >
          <ChevronDown className={cn("size-4 shrink-0 text-text-secondary transition-transform duration-150", !open && "-rotate-90")} aria-hidden="true" />
          Ocultos ({list.length})
          <span className="ml-1 truncate text-xs font-normal text-text-secondary">La misma lista en todos los meses y para todos</span>
        </button>
      </h2>
      {open && (
        <ul id="hidden-reps-list" className="divide-y divide-border border-t border-border">
          {list.map((row) => (
            <HiddenRepItem key={row.salesperson_code} row={row} moved={moved.includes(row)} canManage={canManage} />
          ))}
        </ul>
      )}
    </section>
  );
}

function HiddenRepItem({ row, moved, canManage }: { row: RepRow; moved: boolean; canManage: boolean }) {
  const action = useHiddenRep();
  const [error, setError] = useState<string | null>(null);
  const name = row.name ?? row.salesperson_code;
  const who = [row.hidden_by && `Lo ocultó ${row.hidden_by}`, row.hidden_at && `el ${formatMoment(row.hidden_at)}`].filter(Boolean).join(" ");

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="truncate font-medium">{name}</span>
          <span className="font-mono text-xs text-text-secondary">{row.salesperson_code}</span>
          {row.team && <span className="text-xs text-text-secondary">· {row.team}</span>}
          {moved && <Badge tone="info" className="px-1.5 py-0 text-[11px]">Oculto con movimiento: cuenta en el presupuesto</Badge>}
        </p>
        <p className="text-xs text-text-secondary">
          {who || "Sin registro de quién lo ocultó"}
          {moved && ` · Venta del mes ${formatPesos(row.current.net)}`}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-danger">
            {error}
          </p>
        )}
      </div>
      {canManage && (
        <Button
          variant="outline"
          size="sm"
          className="max-md:h-11"
          disabled={action.isPending}
          aria-label={`Mostrar a ${name}`}
          onClick={() => {
            setError(null);
            action.mutate({ action: "show", code: row.salesperson_code }, { onError: (failure) => setError(errorMessage(failure)) });
          }}
        >
          {action.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
          Mostrar
        </Button>
      )}
    </li>
  );
}
