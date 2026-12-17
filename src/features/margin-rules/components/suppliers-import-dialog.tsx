"use client";

import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { errorMessage } from "@/shared/lib/api-client";

import { useImportSuppliers } from "../hooks/use-margin-rules";
import { SUPPLIER_CHANNELS, formatCount, formatMargin, recomputeMessage, supplierLabel } from "../lib/format";
import type { SupplierImportReport, SupplierMargin } from "../types/margin-rules.types";

const LISTED_CODES = 30;

/**
 * Loads supplier margins from the template or from the Maestro Margen workbook as is. Choosing the
 * file only simulates; «Aplicar cambios» sends it again with `apply`.
 */
export default function SuppliersImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      isForm
      wide
      title="Cargar márgenes de proveedor"
      description="Sube la plantilla o el libro Maestro Margen tal cual (hoja «Margen Proveedor»). Primero se simula y ves qué cambia; nada se escribe hasta aplicar."
    >
      {open && <Importer onClose={onClose} />}
    </Dialog>
  );
}

function Importer({ onClose }: { onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [report, setReport] = useState<SupplierImportReport | null>(null);
  const upload = useImportSuppliers();

  const choose = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!/\.xlsx$/i.test(chosen.name)) {
      setLocalError(`El archivo debe ser .xlsx. Elegiste «${chosen.name}».`);
      return;
    }
    setLocalError(null);
    setFile(chosen);
    setReport(null);
    upload.reset();
    upload.mutate({ file: chosen, apply: false }, { onSuccess: setReport });
  };

  const apply = () => {
    if (!file) return;
    upload.mutate(
      { file, apply: true },
      {
        onSuccess: (applied) => {
          toast.success(
            `Márgenes de ${formatCount(applied.changes.length)} proveedores cargados.${applied.recompute ? ` ${recomputeMessage(applied.recompute)}` : ""}`
          );
          setReport(applied);
        },
      }
    );
  };

  const applied = report?.applied === true;
  const error = localError ?? (upload.isError ? errorMessage(upload.error) : null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="sr-only"
          tabIndex={-1}
          aria-label="Archivo de márgenes de proveedor"
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button variant={report ? "outline" : "primary"} onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
          {upload.isPending && !report ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
          {file ? "Elegir otro archivo" : "Subir archivo"}
        </Button>
        {file && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-text-secondary">
            <FileSpreadsheet className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{file.name}</span>
          </span>
        )}
      </div>
      <ul className="list-disc space-y-1 pl-5 text-[13px] text-text-secondary">
        <li>Acepta 0,18, 18 o 18 %. Una fila con los cuatro márgenes vacíos no se carga; la columna Salsamentarias se ignora.</li>
        <li>Un código repetido con márgenes distintos toma la primera fila. Un código que no está en el maestro comercial no se carga.</li>
      </ul>

      <DialogError message={error} />
      {upload.isPending && !report && <div className="h-24 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Simulando la carga" />}
      {report && <Report report={report} />}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {applied ? "Cerrar" : "Cancelar"}
        </Button>
        {!applied && (
          <Button onClick={apply} disabled={!report || report.changes.length === 0 || upload.isPending}>
            {upload.isPending && report ? "Aplicando…" : "Aplicar cambios"}
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}

function Report({ report }: { report: SupplierImportReport }) {
  return (
    <section className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{report.applied ? "Cambios aplicados" : "Simulación: aún no se aplicó nada"}</h3>
        {report.applied ? <Badge tone="success">Aplicado</Badge> : <Badge tone="info">Simulación</Badge>}
      </div>

      <dl className="grid grid-cols-3 gap-3 text-sm">
        <Count label="Filas leídas" value={report.rows_read} />
        <Count label={report.applied ? "Proveedores cambiados" : "Proveedores que cambian"} value={report.changes.length} />
        <Count label="Sin cambios" value={report.unchanged} />
      </dl>

      {report.recompute && <p className="text-sm">{recomputeMessage(report.recompute)}</p>}

      <CodeList title="Códigos que no están en el maestro comercial: no se cargan" codes={report.unknown_codes} />
      <CodeList title="Códigos repetidos con márgenes distintos: se tomó la primera fila" codes={report.conflicts} />
      {report.issues.length > 0 && (
        <div className="space-y-1.5 text-sm">
          <h4 className="font-semibold">Problemas del archivo ({report.issues.length})</h4>
          <ul className="list-disc space-y-0.5 pl-5 text-[13px]">
            {report.issues.map((issue, index) => (
              <li key={index}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      {report.changes.length > 0 && (
        <div className="space-y-1.5 text-sm">
          <h4 className="font-semibold">{report.applied ? "Qué cambió" : "Qué cambiaría"}</h4>
          <div className="max-h-72 overflow-auto rounded-lg border border-border">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-1.5">Proveedor</th>
                  {SUPPLIER_CHANNELS.map(({ key, label }) => (
                    <th key={key} scope="col" className="px-3 py-1.5 text-right">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.changes.map((change) => (
                  <tr key={change.supplier_code} className="align-top">
                    <td className="max-w-56 px-3 py-1.5">
                      <span className="block truncate">{supplierLabel(change.supplier_code, change.supplier_name)}</span>
                      <span className="block font-mono text-xs text-text-secondary">
                        {change.before === null ? "Nuevo · " : ""}Código {change.supplier_code}
                      </span>
                    </td>
                    {SUPPLIER_CHANNELS.map(({ key }) => (
                      <ChannelCell key={key} before={change.before} after={change.after} channel={key} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

/** The new margin; when it changed, the old one struck above it. */
function ChannelCell({ before, after, channel }: { before: SupplierMargin | null; after: SupplierMargin; channel: (typeof SUPPLIER_CHANNELS)[number]["key"] }) {
  const was = before?.[channel] ?? null;
  const is = after[channel];
  const changed = before !== null && formatMargin(was) !== formatMargin(is);
  return (
    <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">
      {changed && (
        <span className="block text-xs text-text-secondary line-through">
          <span className="sr-only">Antes </span>
          {formatMargin(was)}
        </span>
      )}
      <span className={changed ? "font-medium" : undefined}>{formatMargin(is)}</span>
    </td>
  );
}

function CodeList({ title, codes }: { title: string; codes: string[] }) {
  if (codes.length === 0) return null;
  return (
    <div className="space-y-1 text-sm">
      <h4 className="font-semibold">
        {title} ({codes.length})
      </h4>
      <p className="font-mono text-[13px] text-text-secondary">
        {codes.slice(0, LISTED_CODES).join(", ")}
        {codes.length > LISTED_CODES && ` y ${codes.length - LISTED_CODES} más`}
      </p>
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <dt className="text-xs text-text-secondary">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{formatCount(value)}</dd>
    </div>
  );
}
