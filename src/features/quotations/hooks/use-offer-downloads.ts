"use client";

import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/api-client";

import { downloadOfferPdf } from "../lib/offer";
import { downloadOfferExcel } from "../services/quotations.service";
import type { Quotation } from "../types/quotations.types";

export type OfferFile = "pdf" | "excel";

/**
 * The customer's two files: the PDF drawn in the browser, the workbook from the API. `onDownloaded`
 * hears which version went out, so «Marcar como enviada» knows a file of this version was saved.
 */
export function useOfferDownloads(quotation: Quotation, onDownloaded?: (version: number) => void) {
  const [pending, setPending] = useState<OfferFile | null>(null);
  const download = async (file: OfferFile) => {
    setPending(file);
    try {
      await (file === "pdf" ? downloadOfferPdf(quotation) : downloadOfferExcel(quotation.id));
      onDownloaded?.(quotation.version);
    } catch (failure) {
      toast.error(file === "pdf" ? `No se generó el PDF. ${errorMessage(failure)}` : errorMessage(failure), { duration: Infinity });
    } finally {
      setPending(null);
    }
  };
  return { pending, download };
}
