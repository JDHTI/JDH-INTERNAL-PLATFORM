"use client";

import { useState } from "react";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";

import { downloadListNoticePdf } from "../lib/list-notice";
import { downloadListNoticeExcel } from "../services/quotations.service";
import type { Quotation } from "../types/quotations.types";

const HINT = "«Actualización de lista de precios» para los clientes: precio anterior y nuevo de cada referencia, sin costos ni márgenes";

/**
 * A list update's notice for its customers (API #229), in any status, also pending load and
 * loaded: the workbook from the API, the PDF drawn here with the same rule.
 */
export default function ListNoticeButtons({ quotation }: { quotation: Quotation }) {
  const [pending, setPending] = useState<"pdf" | "excel" | null>(null);
  const download = async (file: "pdf" | "excel") => {
    setPending(file);
    try {
      await (file === "pdf" ? downloadListNoticePdf(quotation) : downloadListNoticeExcel(quotation.id));
    } catch (failure) {
      toast.error(file === "pdf" ? `No se generó el PDF. ${errorMessage(failure)}` : errorMessage(failure), { duration: Infinity });
    } finally {
      setPending(null);
    }
  };
  return (
    <>
      <Button variant="outline" onClick={() => void download("pdf")} disabled={pending !== null} title={HINT} className="max-md:h-11">
        {pending === "pdf" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
        PDF clientes
      </Button>
      <Button variant="outline" onClick={() => void download("excel")} disabled={pending !== null} title={HINT} className="max-md:h-11">
        {pending === "excel" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
        Excel clientes
      </Button>
    </>
  );
}
