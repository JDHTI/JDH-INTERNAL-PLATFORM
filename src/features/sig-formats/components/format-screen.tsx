"use client";

import { createElement, useState } from "react";
import Link from "next/link";
import { Download, FileUp, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";
import { formatIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { useAreaFormat } from "../hooks/use-sig-formats";
import { formatIcon, formatPath, hasScale, versionLine } from "../lib/format";
import { downloadFormatTemplate } from "../services/sig-formats.service";
import { FormatHelp } from "./format-help";
import { FormatError, FormatSkeleton } from "./format-states";
import InspectionsList from "./inspections-list";

/**
 * A format: its SIG code and version, its instructions, «Nueva inspección» for whoever registers
 * (the screen's one primary action, large on the phone), and the inspections below.
 */
export default function FormatScreen({ area, slug }: { area: string; slug: string }) {
  const found = useAreaFormat(area, slug);
  const [downloading, setDownloading] = useState(false);
  useBreadcrumbLabel(formatPath(area, slug), found.status === "ready" ? found.format.short_name : undefined);

  if (found.status === "pending") return <FormatSkeleton />;
  if (found.status === "error") return <FormatError error={found.error} onRetry={found.refetch} area={area} />;

  const data = found.format;
  const canRegister = data.can_register;
  const canManage = data.can_manage;
  const newHref = `${formatPath(area, slug)}/nueva`;

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFormatTemplate(slug, data.code);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 gap-3">
          {createElement(formatIcon(data.icon), { className: "mt-1 size-6 shrink-0 text-text-secondary", "aria-hidden": true })}
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight max-md:text-xl">{data.name}</h1>
            <p className="tabular text-sm text-text-secondary">{versionLine(data.code, data.version, data.issued_on)}</p>
            <p className="text-sm text-text-secondary">
              {data.inspections === 0
                ? "Sin inspecciones todavía."
                : `${new Intl.NumberFormat("es-CO").format(data.inspections)} ${data.inspections === 1 ? "inspección" : "inspecciones"}${
                    data.last_inspected_on ? `, la última del ${formatIso(data.last_inspected_on)}` : ""
                  }.`}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap md:justify-end">
          {canRegister && (
            <Link href={newHref} className={cn(buttonVariants({ size: "lg" }), "max-md:h-12 max-md:text-base")}>
              <Plus aria-hidden="true" />
              Nueva inspección
            </Link>
          )}
          <Button variant="outline" size="lg" className="max-md:h-11" onClick={download} disabled={downloading}>
            {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            Descargar formato original
          </Button>
          {canManage && (
            <Link href={`${formatPath(area, slug)}/historicos`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "max-md:h-11")}>
              <FileUp aria-hidden="true" />
              {data.can_import ? "Históricos y original" : "Formato original"}
            </Link>
          )}
        </div>
      </div>

      <FormatHelp definition={data.definition} />

      <section aria-labelledby="inspecciones-titulo" className="space-y-3">
        <h2 id="inspecciones-titulo" className="text-xl font-semibold tracking-tight">
          Inspecciones
        </h2>
        <InspectionsList
          area={area}
          slug={slug}
          hasCompliance={hasScale(data.definition)}
          emptyAction={
            canRegister ? (
              <Link href={newHref} className={buttonVariants({ variant: "outline" })}>
                <Plus aria-hidden="true" />
                Registrar la primera
              </Link>
            ) : undefined
          }
        />
      </section>
    </div>
  );
}
