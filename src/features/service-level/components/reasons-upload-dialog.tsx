"use client";

import { useId, useRef, useState } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";

import { Alert } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Switch } from "@/shared/components/ui/switch";
import { errorMessage } from "@/shared/lib/api-client";
import { formatBytes } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

import { MAX_FOLLOW_MS, useReasonUpload, useReasonUploads, useUploadReasons } from "../hooks/use-service-level";
import { formatWhen } from "../lib/format";
import type { ReasonUpload, UploadReport } from "../types/service-level.types";

const count = new Intl.NumberFormat("es-CO");
const monthFormat = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
const monthName = (key: string) => monthFormat.format(Date.parse(`${key}-01T00:00:00Z`));

/**
 * Loads the area's workbook of historical reasons (PEDIDOS 10-2026.xlsx, about
 * 190.000 rows). Simulating is the default; the server reads it in the
 * background for about a minute, so the dialog follows the upload until it
 * ends and then shows its report. The last uploads are listed below.
 */
export default function ReasonsUploadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} wide isForm title="Carga histórica de motivos"
      description="Asigna a las líneas pendientes los motivos que el área llevaba en su libro de pedidos (PEDIDOS mm-aaaa.xlsx). El catálogo de motivos se crea y se edita en Pendientes de pedidos, con «Motivos»."
    >
      {open && <Uploader onClose={onClose} />}
    </Dialog>
  );
}

function Uploader({ onClose }: { onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const applyId = useId();
  const overwriteId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [apply, setApply] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const send = useUploadReasons();
  const followed = useReasonUpload(uploadId);
  const history = useReasonUploads(true);
  const upload = followed.data;
  const working = send.isPending || upload?.status === "procesando";

  const choose = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!/\.xlsx$/i.test(chosen.name)) {
      setFileError(`El archivo debe ser .xlsx. Elegiste «${chosen.name}».`);
      return;
    }
    setFileError(null);
    setFile(chosen);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) return;
    send.mutate({ file, apply, overwrite }, { onSuccess: (started) => setUploadId(started.id) });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="sr-only"
          tabIndex={-1}
          aria-label="Libro de pedidos con motivos"
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={working}>
          <Upload aria-hidden="true" /> {file ? "Otro archivo" : "Elegir archivo .xlsx"}
        </Button>
        {file && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-text-secondary">
            <FileSpreadsheet className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{file.name}</span>
            <span className="shrink-0 tabular-nums">· {formatBytes(file.size)}</span>
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <Switch checked={apply} onCheckedChange={setApply} disabled={working} aria-labelledby={applyId} />
          <div id={applyId} className="text-sm">
            <span className="block font-medium">{apply ? "Aplicar" : "Simular"}</span>
            <span className="block text-xs text-text-secondary">
              {apply ? "Las líneas toman los motivos del libro." : "Dice qué haría, sin cambiar ninguna línea."}
            </span>
          </div>
        </div>
        <label htmlFor={overwriteId} className="flex items-start gap-3 text-sm">
          <input
            id={overwriteId}
            type="checkbox"
            checked={overwrite}
            onChange={(event) => setOverwrite(event.target.checked)}
            disabled={working}
            className="mt-0.5 size-4 accent-[var(--primary)]"
          />
          <span>
            <span className="block font-medium">Reemplazar motivos ya asignados</span>
            <span className="block text-xs text-text-secondary">Sin marcar, una línea que ya tiene otro motivo lo conserva.</span>
          </span>
        </label>
      </div>

      <DialogError message={fileError ?? (send.isError ? errorMessage(send.error) : followed.isError ? errorMessage(followed.error) : null)} />

      {upload && <UploadState upload={upload} readAt={followed.dataUpdatedAt} />}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cerrar
        </Button>
        <Button type="submit" disabled={!file || working}>
          {working ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" /> Leyendo el libro…
            </>
          ) : apply ? (
            "Aplicar motivos"
          ) : (
            "Simular"
          )}
        </Button>
      </DialogFooter>

      <History uploads={history.data} loading={history.isPending} current={uploadId} onPick={setUploadId} />
    </form>
  );
}

/** Where the followed upload is: reading, failed, or its report. */
function UploadState({ upload, readAt }: { upload: ReasonUpload; readAt: number }) {
  if (upload.status === "procesando") {
    // Measured at the last poll, which comes every 4 s while it reads.
    const minutes = Math.max(0, Math.floor((readAt - Date.parse(upload.created_at)) / 60_000));
    const stalled = minutes * 60_000 >= MAX_FOLLOW_MS;
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-canvas-subtle px-3 py-3 text-sm" role="status">
        {!stalled && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
        <span>
          {stalled
            ? `«${upload.filename}» sigue en proceso después de ${minutes} minutos. Revisa más tarde en las cargas recientes.`
            : `Leyendo «${upload.filename}»${minutes > 0 ? `, lleva ${minutes} ${minutes === 1 ? "minuto" : "minutos"}` : ""}. El libro de un mes tarda unos 2 minutos; puedes cerrar el diálogo y verlo después en las cargas recientes.`}
        </span>
      </div>
    );
  }
  if (upload.status === "fallida") {
    return <DialogError message={`La carga de «${upload.filename}» falló: ${upload.error ?? "el servidor no dio el motivo."}`} />;
  }
  return upload.report ? <Report upload={upload} report={upload.report} /> : null;
}

function Report({ upload, report }: { upload: ReasonUpload; report: UploadReport }) {
  const months = Object.entries(report.months).sort(([a], [b]) => a.localeCompare(b));
  const left = [
    ["Sin línea en la plataforma", report.not_found],
    ["Sin pendiente en el DWH", report.not_pending],
    ["Motivo desconocido", report.unknown_reason],
    ["Una línea con dos motivos", report.conflicts],
    ["Filas inválidas", report.invalid],
  ] as const;

  return (
    <section className="space-y-3" aria-live="polite" aria-label="Resultado de la carga">
      <div className="flex flex-wrap items-center gap-2">
        {upload.apply ? <Badge tone="success">Aplicada</Badge> : <Badge tone="info">Simulación</Badge>}
        <span className="text-sm text-text-secondary">
          {count.format(report.rows)} filas leídas · {count.format(report.with_reason)} con motivo
          {upload.overwrite && " · reemplazando motivos"}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <Count label={upload.apply ? "Tomaron el motivo" : "Tomarían el motivo"} value={report.assigned} />
        <Count label="Ya lo tenían" value={report.unchanged} />
        <Count label="Conservan otro" value={report.kept} />
      </dl>
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        {left.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-text-secondary">{label}</dt>
            <dd className="tabular-nums">{count.format(value)}</dd>
          </div>
        ))}
      </dl>

      {report.months_not_copied.length > 0 && (
        <Alert severity="warning">
          <span className="block font-medium">Hay meses que la plataforma aún no copia del DWH</span>
          {report.months_not_copied.map(monthName).join(", ")}. Sus filas quedan como «sin línea en la plataforma». El proceso diario los
          irá copiando; después puedes volver a cargar el libro.
        </Alert>
      )}

      {months.length > 0 && (
        <div className="max-h-48 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Filas del libro por mes y cuántas encontraron su línea</caption>
            <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-1.5">Mes</th>
                <th scope="col" className="px-3 py-1.5 text-right">Filas</th>
                <th scope="col" className="px-3 py-1.5 text-right">Con línea</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {months.map(([month, value]) => (
                <tr key={month} className={cn(report.months_not_copied.includes(month) && "text-text-secondary")}>
                  <th scope="row" className="px-3 py-1 font-normal">
                    {monthName(month).replace(/^./, (letter) => letter.toUpperCase())}
                  </th>
                  <td className="px-3 py-1 text-right tabular-nums">{count.format(value.rows)}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{count.format(value.matched)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {report.issues.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            Filas con problema ({count.format(report.issues_total)}
            {report.issues_total > report.issues.length && `, se muestran ${count.format(report.issues.length)}`})
          </summary>
          <div className="mt-2 max-h-60 overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-1.5">Fila</th>
                  <th scope="col" className="px-3 py-1.5">Pedido</th>
                  <th scope="col" className="px-3 py-1.5">Referencia</th>
                  <th scope="col" className="px-3 py-1.5">C.O.</th>
                  <th scope="col" className="px-3 py-1.5">Motivo</th>
                  <th scope="col" className="px-3 py-1.5">Problema</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.issues.map((issue, index) => (
                  <tr key={`${issue.row ?? "x"}-${index}`}>
                    <td className="px-3 py-1 tabular-nums">{issue.row ?? "—"}</td>
                    <td className="px-3 py-1">{issue.document ?? "—"}</td>
                    <td className="px-3 py-1 font-mono">{issue.sku ?? "—"}</td>
                    <td className="px-3 py-1">{issue.co ?? "—"}</td>
                    <td className="px-3 py-1">{issue.reason ?? "—"}</td>
                    <td className="px-3 py-1">{issue.problem}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2">
      <dt className="text-xs text-text-secondary">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{count.format(value)}</dd>
    </div>
  );
}

const STATUS_LOOK = {
  procesando: { tone: "info", label: "Leyendo" },
  terminada: { tone: "success", label: "Terminada" },
  fallida: { tone: "danger", label: "Fallida" },
} as const;

/** The last 20 uploads; «Ver» opens one's report above. */
function History({
  uploads,
  loading,
  current,
  onPick,
}: {
  uploads: ReasonUpload[] | undefined;
  loading: boolean;
  current: string | null;
  onPick: (id: string) => void;
}) {
  if (loading) return <div className="h-16 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las cargas recientes" />;
  if (!uploads || uploads.length === 0) return null;
  return (
    <details className="border-t border-border pt-3 text-sm">
      <summary className="cursor-pointer font-medium">Cargas recientes ({uploads.length})</summary>
      <ul className="mt-2 divide-y divide-border">
        {uploads.map((item) => {
          const look = STATUS_LOOK[item.status];
          return (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span className="min-w-0">
                <span className="block truncate">{item.filename}</span>
                <span className="block text-xs text-text-secondary">
                  {formatWhen(item.created_at)} · {item.uploaded_by} · {item.apply ? "aplicada" : "simulación"}
                  {item.overwrite && ", reemplazando"}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <Badge tone={look.tone}>{look.label}</Badge>
                <Button type="button" variant="ghost" size="sm" onClick={() => onPick(item.id)} disabled={item.id === current}>
                  {item.id === current ? "Abierta" : "Ver"}
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
