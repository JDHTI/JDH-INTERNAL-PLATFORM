"use client";

import { useRouter } from "next/navigation";
import { FileSpreadsheet, FileText, Loader2, X } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { useOfferDownloads } from "../hooks/use-offer-downloads";
import { useQuotation } from "../hooks/use-quotations";
import { offerLines } from "../lib/offer";
import type { Quotation } from "../types/quotations.types";
import OfferPages from "./offer-document";
import { QuotationLoadError } from "./quotations-gate";

/**
 * The customer's offer as it will be sent, on Letter sheets, in its own tab
 * (the editor stays where it was). Two exits: the workbook from the API and
 * the PDF drawn in the browser, both saved straight away.
 */
export default function OfferPreview({ quotationId, basePath }: { quotationId: string; basePath: string }) {
  const quotation = useQuotation(quotationId);
  useBreadcrumbLabel(`${basePath}/${quotationId}`, quotation.data?.customer_name);
  useBreadcrumbLabel(`${basePath}/${quotationId}/oferta`, "Oferta para el cliente");

  if (quotation.isPending) {
    return <div className="mx-auto h-[70vh] max-w-[8.5in] animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando la oferta" />;
  }
  if (quotation.isError && !quotation.data) {
    return <QuotationLoadError error={quotation.error} onRetry={() => void quotation.refetch()} subject="esta oferta" />;
  }
  return <Preview quotation={quotation.data} basePath={basePath} />;
}

function Preview({ quotation, basePath }: { quotation: Quotation; basePath: string }) {
  const router = useRouter();
  const { pending, download, dialog } = useOfferDownloads(quotation);
  const empty = offerLines(quotation).length === 0;

  /** A tab opened from the editor with one page of history can close itself; otherwise go to the quotation. */
  const close = () => {
    window.close();
    setTimeout(() => router.push(`${basePath}/${quotation.id}`), 150);
  };

  return (
    <div className="space-y-4">
      <div className="mx-auto flex w-full max-w-[8.5in] flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold">Oferta para {quotation.customer_name}</h1>
          <p className="text-[13px] text-text-secondary">Tamaño carta, como la recibe el cliente.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={close} className="max-md:h-11">
            <X aria-hidden="true" /> Cerrar
          </Button>
          <Button variant="outline" onClick={() => void download("excel")} disabled={pending !== null || empty} className="max-md:h-11">
            {pending === "excel" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />} Excel
          </Button>
          <Button onClick={() => void download("pdf")} disabled={pending !== null || empty} className="max-md:h-11">
            {pending === "pdf" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />} PDF
          </Button>
        </div>
      </div>
      <OfferPages quotation={quotation} />
      {dialog}
    </div>
  );
}
