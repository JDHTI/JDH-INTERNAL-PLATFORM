"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { ApiError, errorMessage } from "@/shared/lib/api-client";

import { formatCount, formatMoney } from "../lib/format";
import { downloadOfferPdf } from "../lib/offer";
import { downloadOfferExcel, getUnpriced } from "../services/quotations.service";
import type { Quotation, Unpriced } from "../types/quotations.types";
import { useApplyOptimal } from "./use-quotations";

export type OfferFile = "pdf" | "excel";

/**
 * The customer's two files: the PDF drawn in the browser, the workbook from the API. `onDownloaded`
 * hears which version went out, so «Marcar como enviada» knows a file of this version was saved.
 *
 * API #229: an active reference the customer never bought and with no new price goes in the offer
 * at its optimal price (else the minimum); one with neither stays out. Before a customer
 * quotation's file, the API names them; with any, `dialog` asks whether they keep that price as
 * their new one («Continuar») or the advisor prices them («Corregir»). A quotation that can no
 * longer be edited (409) downloads with them at the optimal price. The caller renders `dialog`.
 */
export function useOfferDownloads(quotation: Quotation, onDownloaded?: (version: number) => void) {
  const [pending, setPending] = useState<OfferFile | null>(null);
  const [prompt, setPrompt] = useState<{ file: OfferFile; unpriced: Unpriced } | null>(null);
  const [promptError, setPromptError] = useState<{ message: string; canSkip: boolean } | null>(null);
  const apply = useApplyOptimal(quotation.id);

  const save = async (file: OfferFile, target: Quotation) => {
    setPending(file);
    try {
      await (file === "pdf" ? downloadOfferPdf(target) : downloadOfferExcel(target.id));
      onDownloaded?.(target.version);
    } catch (failure) {
      toast.error(file === "pdf" ? `No se generó el PDF. ${errorMessage(failure)}` : errorMessage(failure), { duration: Infinity });
    } finally {
      setPending(null);
    }
  };

  const download = async (file: OfferFile) => {
    if (quotation.kind !== "cotizacion") return save(file, quotation);
    setPending(file);
    let unpriced: Unpriced;
    try {
      unpriced = await getUnpriced(quotation.id);
    } catch (failure) {
      // The check must not keep the customer's file from going out.
      toast.warning(`No se revisaron las referencias sin precio: ${errorMessage(failure)}`);
      return save(file, quotation);
    }
    if (unpriced.items.length === 0) return save(file, quotation);
    setPending(null);
    setPromptError(null);
    setPrompt({ file, unpriced });
  };

  // Without a cost there is no optimal nor minimum: those stay out of the file whatever is chosen.
  const unpricedOut = prompt?.unpriced.items.filter((item) => item.price_to_apply === null).length ?? 0;

  const close = () => {
    setPrompt(null);
    setPromptError(null);
  };

  const continueWithOptimal = () => {
    if (!prompt) return;
    setPromptError(null);
    apply.mutate(prompt.unpriced.version, {
      onSuccess: (updated) => {
        const file = prompt.file;
        close();
        const skipped = updated.skipped ?? [];
        if (skipped.length > 0) {
          toast.warning(
            `${skipped.length === 1 ? "1 referencia quedó" : `${formatCount(skipped.length)} referencias quedaron`} sin precio y no sale${skipped.length === 1 ? "" : "n"} en la oferta: ${skipped
              .map((item) => (item.sku ? `${item.sku} (${item.reason})` : item.reason))
              .join("; ")}.`,
            { duration: Infinity }
          );
        }
        void save(file, updated);
      },
      onError: (failure) =>
        setPromptError({
          message: errorMessage(failure),
          // Changed or locked (sent, accepted…): the file can still go out without them.
          canSkip: failure instanceof ApiError && failure.status === 409,
        }),
    });
  };

  const dialog = (
    <Dialog
      open={prompt !== null}
      onOpenChange={(open) => !open && !apply.isPending && close()}
      wide
      title="Referencias sin precio"
      description="Estas referencias no tienen precio y quedarán con el precio óptimo. Si prefieres ponerles el precio a mano, elige «Corregir»."
    >
      {prompt && (
        <>
          <div className="max-h-[50dvh] overflow-y-auto rounded-md border border-border [scrollbar-width:thin]">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Referencias sin precio y el precio que tomarán</caption>
              <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-2">Referencia</th>
                  <th scope="col" className="px-3 py-2">Descripción</th>
                  <th scope="col" className="px-3 py-2 text-right">Precio que tomará</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {prompt.unpriced.items.map((item) => (
                  <tr key={item.sku}>
                    <td className="px-3 py-2 font-mono text-[13px]">{item.sku}</td>
                    <td className="px-3 py-2">{item.description ?? "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                      {item.price_to_apply === null ? (
                        <span className="text-warning">Sin óptimo ni mínimo: no sale</span>
                      ) : (
                        formatMoney(item.price_to_apply)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {promptError && <DialogError message={promptError.message} />}
          {promptError?.canSkip && (
            <p className="mt-3 text-sm text-text-secondary">
              El archivo ya las trae a su precio óptimo (o al mínimo si no tiene óptimo).
              {unpricedOut > 0 &&
                ` ${unpricedOut === 1 ? "La que no tiene" : `Las ${formatCount(unpricedOut)} que no tienen`} óptimo ni mínimo no ${
                  unpricedOut === 1 ? "sale" : "salen"
                } en la oferta.`}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={close} disabled={apply.isPending} className="max-md:h-11">
              Corregir
            </Button>
            {promptError?.canSkip ? (
              <Button
                onClick={() => {
                  const file = prompt.file;
                  close();
                  void save(file, quotation);
                }}
                className="max-md:h-11"
              >
                Descargar con el precio óptimo
              </Button>
            ) : (
              <Button onClick={continueWithOptimal} disabled={apply.isPending} className="max-md:h-11">
                {apply.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
                Continuar
              </Button>
            )}
          </DialogFooter>
        </>
      )}
    </Dialog>
  );

  return { pending, download, dialog };
}
