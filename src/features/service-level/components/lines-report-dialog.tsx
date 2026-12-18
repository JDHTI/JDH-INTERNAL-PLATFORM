"use client";

import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { formatIsoRange } from "@/shared/components/ui/date-range-picker";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { errorMessage } from "@/shared/lib/api-client";
import { formatBytes } from "@/shared/lib/format";

import { MAX_FOLLOW_MS, useDownloadLinesReport, useLinesReport, useLinesReports } from "../hooks/use-service-level";
import { formatWhen } from "../lib/format";
import type { LinesReport } from "../types/service-level.types";

const count = new Intl.NumberFormat("es-CO");

const STATUS_LOOK = {
  procesando: { tone: "info", label: "Generando" },
  terminado: { tone: "success", label: "Listo" },
  fallido: { tone: "danger", label: "Falló" },
} as const;

/**
 * Follows the Excel report just asked for (the screen's filters): the server
 * writes it in the background, about a minute for a month, and then it can be
 * downloaded. The person's reports of the last 7 days are listed below, so
 * closing the dialog does not lose one.
 */
export default function LinesReportDialog({
  reportId,
  starting,
  startError,
  onPick,
  onClose,
}: {
  /** The report the dialog follows; null while it is being asked for. */
  reportId: string | null;
  starting: boolean;
  startError: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const open = reportId !== null || starting || startError !== null;
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} wide title="Reporte en Excel de pendientes">
      {open && <Follower reportId={reportId} starting={starting} startError={startError} onPick={onPick} onClose={onClose} />}
    </Dialog>
  );
}

function Follower({
  reportId,
  starting,
  startError,
  onPick,
  onClose,
}: {
  reportId: string | null;
  starting: boolean;
  startError: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const followed = useLinesReport(reportId);
  const history = useLinesReports(true);
  const download = useDownloadLinesReport();
  const report = followed.data;
  const save = (item: LinesReport) => download.mutate(item, { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) });

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">
        Lleva los filtros de la pantalla. Tiene dos hojas: «Resumen», con los indicadores y los indicadores por C.O., y «Detalle», con
        todas las líneas, sus fechas, motivo, responsable, clases ABCD y MTS/MTO.
      </p>

      <DialogError message={startError ?? (followed.isError ? errorMessage(followed.error) : null)} />

      {starting && !report ? (
        <Working text="Pidiendo el reporte…" />
      ) : report ? (
        <ReportState report={report} readAt={followed.dataUpdatedAt} downloading={download.isPending} onDownload={() => save(report)} />
      ) : null}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      </DialogFooter>

      {history.data && history.data.length > 0 && (
        <details className="border-t border-border pt-3 text-sm">
          <summary className="cursor-pointer font-medium">Mis reportes de los últimos 7 días ({history.data.length})</summary>
          <ul className="mt-2 divide-y divide-border">
            {history.data.map((item) => {
              const look = STATUS_LOOK[item.status];
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0">
                    <span className="block truncate">{formatIsoRange({ from: item.since, to: item.until })}</span>
                    <span className="block text-xs text-text-secondary">
                      Pedido el {formatWhen(item.created_at)}
                      {item.lines !== null && <> · {count.format(item.lines)} líneas</>}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone={look.tone}>{look.label}</Badge>
                    {item.status === "terminado" ? (
                      <Button variant="ghost" size="sm" onClick={() => save(item)} disabled={download.isPending}>
                        <Download aria-hidden="true" /> Descargar
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => onPick(item.id)} disabled={item.id === reportId}>
                        {item.id === reportId ? "Abierto" : "Ver"}
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}

function Working({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-canvas-subtle px-3 py-3 text-sm" role="status">
      <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

function ReportState({
  report,
  readAt,
  downloading,
  onDownload,
}: {
  report: LinesReport;
  /** When the last poll answered, to say how long it has been writing. */
  readAt: number;
  downloading: boolean;
  onDownload: () => void;
}) {
  const period = formatIsoRange({ from: report.since, to: report.until });
  if (report.status === "procesando") {
    const minutes = Math.max(0, Math.floor((readAt - Date.parse(report.created_at)) / 60_000));
    if (minutes * 60_000 >= MAX_FOLLOW_MS) {
      return (
        <p className="rounded-lg border border-border bg-canvas-subtle px-3 py-3 text-sm" role="status">
          El reporte de {period} sigue generándose después de {minutes} minutos. Búscalo más tarde en «Mis reportes».
        </p>
      );
    }
    return (
      <Working
        text={`Generando el reporte de ${period}${minutes > 0 ? `, lleva ${minutes} ${minutes === 1 ? "minuto" : "minutos"}` : ""}. Un mes tarda alrededor de un minuto; puedes cerrar el diálogo y descargarlo después desde «Mis reportes».`}
      />
    );
  }
  if (report.status === "fallido") {
    return <DialogError message={`El reporte de ${period} falló: ${report.error ?? "el servidor no dio el motivo."}`} />;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-3" role="status">
      <span className="min-w-0 text-sm">
        <span className="block truncate font-medium">{report.file_name ?? "Reporte listo"}</span>
        <span className="block text-xs text-text-secondary">
          {period}
          {report.lines !== null && <> · {count.format(report.lines)} líneas</>}
          {report.size_bytes !== null && <> · {formatBytes(report.size_bytes)}</>}
        </span>
      </span>
      <Button onClick={onDownload} disabled={downloading}>
        {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} Descargar Excel
      </Button>
    </div>
  );
}
