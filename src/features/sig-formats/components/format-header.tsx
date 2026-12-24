"use client";

import { createElement, useState } from "react";
import Link from "next/link";
import { Download, FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { formatIcon, formatPath, versionLine } from "../lib/format";
import { downloadFormatTemplate } from "../services/sig-formats.service";
import type { Format } from "../types/sig-formats.types";

/**
 * The head of a format's page: its name, SIG code and version, a line on its activity, and what
 * every format has: its original sheet to download and, for management, to replace. `actions` goes
 * first: the screen's own.
 */
export default function FormatHeader({
  area,
  format,
  line,
  actions,
}: {
  area: string;
  format: Format;
  line?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFormatTemplate(format.slug, format.code);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="flex min-w-0 gap-3">
        {createElement(formatIcon(format.icon), { className: "mt-1 size-6 shrink-0 text-text-secondary", "aria-hidden": true })}
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight max-md:text-xl">{format.name}</h1>
          <p className="tabular text-sm text-text-secondary">{versionLine(format.code, format.version, format.issued_on)}</p>
          {line && <p className="text-sm text-text-secondary">{line}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap md:justify-end">
        {actions}
        <Button variant="outline" size="lg" className="max-md:h-11" onClick={download} disabled={downloading}>
          {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          Descargar formato original
        </Button>
        {format.can_manage && (
          <Link
            href={`${formatPath(area, format.slug)}/historicos`}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "max-md:h-11")}
          >
            <FileUp aria-hidden="true" />
            {format.can_import ? "Históricos y original" : "Cambiar el original"}
          </Link>
        )}
      </div>
    </div>
  );
}
