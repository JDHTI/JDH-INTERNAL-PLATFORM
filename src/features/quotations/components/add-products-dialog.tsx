"use client";

import { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, PackagePlus, X } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Textarea } from "@/shared/components/ui/field";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useStockCheck } from "../hooks/use-quotations";
import { MAX_REFERENCES_PER_IMPORT, formatCount, parseReferenceText } from "../lib/format";
import type { ImportResult, Quotation, StockCheck, StockCheckItem } from "../types/quotations.types";
import ProductMultiSearch, { type ProductPick } from "./product-multi-search";

export type ImportPick = ProductPick;

export interface ImportDraft {
  picks: ImportPick[];
  text: string;
}

export const EMPTY_DRAFT: ImportDraft = { picks: [], text: "" };

/**
 * Add references to the quotation: pick them from the master, paste a column
 * from Excel, or both; everything goes in one request. References already in
 * the quotation are revalidated, not refused, and unknown ones do not block
 * the rest. The draft lives in the editor, so the dialog can close the moment
 * it is sent (the table paints the rows as pending) and reopen with what is
 * left to fix.
 */
export default function AddProductsDialog({
  quotation,
  open,
  onOpenChange,
  draft,
  onDraftChange,
  result,
  error,
  onSubmit,
  adding,
  busy,
  onQuickAdd,
}: {
  quotation: Quotation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: ImportDraft;
  onDraftChange: (draft: ImportDraft) => void;
  /** The last paste's outcome, when it left references to correct. */
  result: ImportResult | null;
  error: string | null;
  /** Sends the draft, or only `skus` when the stock review left some out. */
  onSubmit: (skus?: string[]) => void;
  /** References on their way in, marked in the results. */
  adding: string[];
  /** An add is on its way: Enter waits, since one add at a time keeps the quotation's version. */
  busy: boolean;
  /** Enter in the search: add these now and leave the dialog, the search and the table as they are. */
  onQuickAdd: (picks: ImportPick[]) => void;
}) {
  const pasteId = useId();
  const existing = new Set(quotation.lines.map((line) => line.sku));
  const pasted = parseReferenceText(draft.text);
  const all = [...new Set([...draft.picks.map((pick) => pick.sku), ...pasted.skus])];
  const fresh = all.filter((sku) => !existing.has(sku)).length;
  const already = all.length - fresh;
  const tooMany = all.length > MAX_REFERENCES_PER_IMPORT;

  const setPicks = (picks: ImportPick[]) => onDraftChange({ ...draft, picks });

  /*
   * API #229: before adding, the stock of what is new to the quotation. The ones with stock go in
   * at once; the ones without stay in the draft, set apart under «Productos sin existencia», for
   * the advisor to add anyway or leave out. A review holds while the draft is what it reviewed.
   */
  const stock = useStockCheck(quotation.id);
  const signature = [...all].sort().join("|");
  const [review, setReview] = useState<{ signature: string; label: string; items: StockCheckItem[] } | null>(null);
  const [forced, setForced] = useState<Set<string>>(() => new Set());
  const [checkFailed, setCheckFailed] = useState<{ signature: string; message: string } | null>(null);
  const reviewed = review !== null && review.signature === signature ? review : null;
  const unchecked = checkFailed !== null && checkFailed.signature === signature ? checkFailed.message : null;
  const withoutStock = new Set(reviewed?.items.map((item) => item.sku) ?? []);
  const toSend = reviewed ? all.filter((sku) => !withoutStock.has(sku) || forced.has(sku)) : all;
  const pickOf = (sku: string): ImportPick => draft.picks.find((pick) => pick.sku === sku) ?? { sku };

  const add = async (candidates: string[], quick: boolean) => {
    if (candidates.length === 0 || candidates.length > MAX_REFERENCES_PER_IMPORT || busy || stock.isPending) return;
    const send = (skus: string[]) => (quick ? onQuickAdd(skus.map(pickOf)) : onSubmit(skus.length === all.length ? undefined : skus));
    // Reviewed already, or the review could not be made: what is left goes as the advisor chose.
    if (reviewed || unchecked) {
      setReview(null);
      setCheckFailed(null);
      send(reviewed ? toSend : candidates);
      return;
    }
    const newOnes = candidates.filter((sku) => !existing.has(sku));
    if (newOnes.length === 0) return send(candidates);
    let answer: StockCheck;
    try {
      answer = await stock.mutateAsync(newOnes);
    } catch (failure) {
      setCheckFailed({ signature, message: errorMessage(failure) });
      return;
    }
    const missing = answer.items.filter((item) => !item.in_stock);
    if (missing.length === 0) return send(candidates);
    const missingSkus = new Set(missing.map((item) => item.sku));
    const ready = candidates.filter((sku) => !missingSkus.has(sku));
    if (ready.length > 0) onQuickAdd(ready.map(pickOf));
    // Only the ones without stock stay, whatever else the draft had: the rest was just sent.
    const left = missing.map((item) => pickOf(item.sku));
    onDraftChange({ picks: left, text: "" });
    setReview({ signature: left.map((pick) => pick.sku).sort().join("|"), label: answer.label, items: missing });
    setForced(new Set());
  };

  const submitLabel = stock.isPending
    ? "Revisando existencia…"
    : reviewed
      ? toSend.length === 0
        ? "Marca las que agregas igual"
        : `Agregar ${toSend.length === 1 ? "1" : formatCount(toSend.length)} igualmente`
      : unchecked
        ? "Agregar sin revisar existencia"
        : all.length === 0
          ? "Agregar"
          : all.length === 1
            ? "Agregar 1 referencia"
            : `Agregar ${formatCount(all.length)} referencias`;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      isForm
      // Wide enough for the descriptions to read whole beside the paste box.
      extraWide
      title="Agregar productos a la cotización"
      description="Busca y marca varios productos, o pega una columna de Excel. Los nuevos entran de primeros en la lista, con su precio sugerido, apoyos e impuesto al consumo; los que ya están se revalidan con los datos de hoy y conservan su precio nuevo."
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!tooMany) void add(all, false);
        }}
      >
        {result && <ResultSummary result={result} />}

        {reviewed && (
          <NoStockReview
            label={reviewed.label}
            items={reviewed.items}
            picks={draft.picks}
            forced={forced}
            onForcedChange={setForced}
            onDiscard={() => {
              onDraftChange(EMPTY_DRAFT);
              setReview(null);
            }}
          />
        )}
        {unchecked && (
          <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-surface px-3 py-2 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              No se pudo revisar la existencia: {unchecked.replace(/\.?$/, ".")} Puedes agregarlas igual; revisa su existencia en la tabla.
            </span>
          </p>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <ProductMultiSearch
              picked={draft.picks}
              existing={existing}
              onToggle={(pick) =>
                setPicks(
                  draft.picks.some((item) => item.sku === pick.sku)
                    ? draft.picks.filter((item) => item.sku !== pick.sku)
                    : [...draft.picks, pick]
                )
              }
              onPickMany={(picks) => setPicks([...draft.picks, ...picks])}
              adding={adding}
              onEnter={(match) => {
                const picks = draft.picks.length > 0 ? draft.picks : match ? [match] : [];
                void add(
                  picks.map((pick) => pick.sku),
                  true
                );
              }}
            />
            {draft.picks.length > 0 && (
              <h3 className="text-[13px] font-medium">
                Marcados <span className="tabular-nums">({formatCount(draft.picks.length)})</span>
              </h3>
            )}
            {draft.picks.length > 0 && (
              <ul className="max-h-40 divide-y divide-border overflow-y-auto rounded-md border border-border" aria-label="Productos marcados">
                {draft.picks.map((pick) => (
                  <li key={pick.sku} className="flex min-h-10 items-center gap-3 px-3 py-1.5 text-sm">
                    <span className="w-16 shrink-0 font-mono text-[13px]">{pick.sku}</span>
                    <span className="min-w-0 flex-1 break-words">{pick.description ?? "—"}</span>
                    {existing.has(pick.sku) && <span className="shrink-0 text-xs text-text-secondary">Se revalida</span>}
                    <button
                      type="button"
                      onClick={() => setPicks(draft.picks.filter((item) => item.sku !== pick.sku))}
                      aria-label={`Quitar ${pick.sku} de la lista`}
                      className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-11"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <label htmlFor={pasteId} className="block text-[13px] font-medium">Pegar referencias</label>
            <Textarea
              id={pasteId}
              value={draft.text}
              onChange={(event) => onDraftChange({ ...draft, text: event.target.value })}
              placeholder="Pega una columna de Excel o separa por comas"
              aria-describedby={`${pasteId}-count`}
              className="min-h-32 font-mono"
              spellCheck={false}
            />
            <p id={`${pasteId}-count`} className="text-[13px] text-text-secondary" aria-live="polite">
              {pasted.skus.length === 0
                ? "Una por línea, o separadas por coma, punto y coma, tabulador o espacio."
                : `${pasted.skus.length === 1 ? "Se detectó 1 referencia" : `Se detectaron ${formatCount(pasted.skus.length)} referencias`}${
                    pasted.repeated === 1
                      ? " (1 repetida se cuenta una vez)"
                      : pasted.repeated > 1
                        ? ` (${formatCount(pasted.repeated)} repetidas se cuentan una vez)`
                        : ""
                  }.`}
            </p>
          </div>
        </div>

        <p className="text-sm" aria-live="polite">
          {all.length === 0
            ? "Aún no hay referencias para enviar."
            : [
                fresh > 0 ? `${formatCount(fresh)} ${fresh === 1 ? "nueva" : "nuevas"}` : null,
                already > 0 ? `${formatCount(already)} ya en la cotización (se revalidan)` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
        </p>
        {tooMany && (
          <p role="alert" className="text-sm text-danger">
            Son {formatCount(all.length)}; se envían máximo {MAX_REFERENCES_PER_IMPORT} por vez. Divide la lista.
          </p>
        )}

        <DialogError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="max-md:h-11">Cancelar</Button>
          <Button
            type="submit"
            disabled={all.length === 0 || tooMany || busy || stock.isPending || (reviewed !== null && toSend.length === 0)}
            className="max-md:h-11"
          >
            {stock.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <PackagePlus aria-hidden="true" />}
            <span aria-live="polite">{submitLabel}</span>
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/**
 * «Productos sin existencia»: what has no stock in the quotation's warehouses, ticked one by one
 * to add anyway. The ones with stock were already added without asking.
 */
function NoStockReview({
  label,
  items,
  picks,
  forced,
  onForcedChange,
  onDiscard,
}: {
  label: string;
  items: StockCheckItem[];
  picks: ImportPick[];
  forced: Set<string>;
  onForcedChange: (next: Set<string>) => void;
  onDiscard: () => void;
}) {
  const headingId = useId();
  const allForced = items.every((item) => forced.has(item.sku));
  const toggle = (sku: string) => {
    const next = new Set(forced);
    if (next.has(sku)) next.delete(sku);
    else next.add(sku);
    onForcedChange(next);
  };
  return (
    <section aria-labelledby={headingId} className="space-y-2 rounded-md border border-border bg-warning-surface px-3 py-3 text-sm">
      <h3 id={headingId} className="flex items-start gap-2 font-medium">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
        <span>
          Productos sin existencia ({formatCount(items.length)}){label ? ` en ${label}` : ""}
        </span>
      </h3>
      <p>¿Los agregas igual? Marca los que sí; los demás no se agregan. Los que tienen existencia ya se agregaron.</p>
      <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-md border border-border bg-surface" aria-label="Productos sin existencia">
        {items.map((item) => {
          const description = picks.find((pick) => pick.sku === item.sku)?.description;
          return (
            <li key={item.sku}>
              <label className="flex min-h-10 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-canvas-subtle">
                <input
                  type="checkbox"
                  checked={forced.has(item.sku)}
                  onChange={() => toggle(item.sku)}
                  className="size-4 shrink-0 accent-[var(--primary)] max-md:size-5"
                />
                <span className="w-16 shrink-0 font-mono text-[13px]">{item.sku}</span>
                <span className="min-w-0 flex-1 break-words">{description ?? "—"}</span>
                <span className="shrink-0 text-xs text-text-secondary">Sin existencia</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onForcedChange(allForced ? new Set() : new Set(items.map((item) => item.sku)))}
          className="max-md:h-11"
        >
          {allForced ? "Desmarcar todos" : "Agregar igualmente todos"}
        </Button>
        <Button variant="ghost" size="sm" onClick={onDiscard} className="max-md:h-11">
          No agregar ninguno
        </Button>
      </div>
    </section>
  );
}

/**
 * What the last paste did, shown when some references could not be added: the
 * unknown ones are back in the paste box to correct, the inactive ones are
 * only listed (retyping them will not help).
 */
function ResultSummary({ result }: { result: ImportResult }) {
  const counts = [
    result.added.length > 0 ? `${formatCount(result.added.length)} ${result.added.length === 1 ? "agregada" : "agregadas"}` : null,
    result.revalidated.length > 0
      ? `${formatCount(result.revalidated.length)} ${result.revalidated.length === 1 ? "revalidada" : "revalidadas"}`
      : null,
  ].filter(Boolean);
  return (
    <div className="space-y-2 rounded-md bg-warning-surface px-3 py-2 text-sm" role="status">
      {counts.length > 0 && (
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <span>{counts.join(" · ")}.</span>
        </p>
      )}
      {result.not_found.length > 0 && (
        <p className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            <strong>No existen en el maestro ({formatCount(result.not_found.length)}):</strong>{" "}
            <span className="font-mono">{result.not_found.join(", ")}</span>. Quedaron abajo para que las corrijas.
          </span>
        </p>
      )}
      {result.inactive.length > 0 && (
        <p className={cn("flex items-start gap-2")}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            <strong>Inactivas, no se agregan ({formatCount(result.inactive.length)}):</strong>{" "}
            <span className="font-mono">{result.inactive.join(", ")}</span>.
          </span>
        </p>
      )}
    </div>
  );
}
