"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { errorMessage } from "@/shared/lib/api-client";

import { useUploadIncreaseWorkbook } from "../hooks/use-increase-requests";
import type { IncreaseUploadReport } from "../types/increase-requests.types";
import IncreaseLinesTable from "./increase-lines-table";
import { SupportPicker } from "./support-file";

const numberFormat = new Intl.NumberFormat("es-CO");

/**
 * The supplier's MAESTRA, back with its new costs. Choosing the file reads it
 * and reports what it would create, the rows that stay out with their problem,
 * and the supplier novelties (inactive references, rows marked DESCONTINUADO).
 * Bad rows no longer stop it: only a file with nothing to save does. An
 * optional support (PDF, picture, Excel or Word) goes with both. «Crear
 * solicitud» sends it again to create the request in review, and opens it.
 */
export default function IncreaseUploadDialog({
  supplier,
  basePath,
  onClose,
}: {
  supplier: { code: string; name: string } | null;
  /** The view's path, to open the created request under it. */
  basePath: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={supplier !== null}
      onOpenChange={(next) => !next && onClose()}
      isForm
      wide
      title="Cargar la MAESTRA del proveedor"
      description={supplier ? `${supplier.name} · código ${supplier.code}` : undefined}
    >
      {supplier && <Uploader key={supplier.code} supplierCode={supplier.code} basePath={basePath} onClose={onClose} />}
    </Dialog>
  );
}

function Uploader({ supplierCode, basePath, onClose }: { supplierCode: string; basePath: string; onClose: () => void }) {
  const router = useRouter();
  const noteId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [support, setSupport] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [report, setReport] = useState<IncreaseUploadReport | null>(null);
  const upload = useUploadIncreaseWorkbook();

  /** Reads the workbook again without saving; the support travels too, so a bad one shows here. */
  const simulate = (workbook: File, nextSupport: File | null) => {
    setReport(null);
    upload.reset();
    upload.mutate({ supplier: supplierCode, file: workbook, note, support: nextSupport, apply: false }, { onSuccess: setReport });
  };

  const choose = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!/\.(xlsx|xlsm)$/i.test(chosen.name)) {
      setLocalError(`El archivo debe ser .xlsx. Elegiste «${chosen.name}».`);
      return;
    }
    setLocalError(null);
    setFile(chosen);
    simulate(chosen, support);
  };

  const chooseSupport = (next: File | null) => {
    setSupport(next);
    if (file) simulate(file, next);
  };

  const apply = () => {
    if (!file) return;
    upload.mutate(
      { supplier: supplierCode, file, note, support, apply: true },
      {
        onSuccess: (applied) => {
          const extras = [
            applied.issues.length > 0 ? `${numberFormat.format(applied.issues.length)} ${applied.issues.length === 1 ? "fila quedó" : "filas quedaron"} por fuera` : null,
            applied.novelties_recorded > 0
              ? `${numberFormat.format(applied.novelties_recorded)} ${applied.novelties_recorded === 1 ? "novedad guardada" : "novedades guardadas"}`
              : null,
          ].filter(Boolean);
          const head = applied.request_id
            ? `Solicitud creada con ${numberFormat.format(applied.lines.length)} líneas, en revisión.`
            : "El archivo no trae alzas: no se creó solicitud.";
          toast.success(`${head}${extras.length > 0 ? ` ${extras.join(" y ")}.` : ""}`);
          onClose();
          if (applied.request_id) router.push(`${basePath}/${applied.request_id}`);
        },
      }
    );
  };

  const error = localError ?? (upload.isError ? errorMessage(upload.error) : null);
  const canApply = report !== null && !report.blocked && (report.lines.length > 0 || report.novelties.length > 0) && !upload.isPending;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xlsm"
          className="sr-only"
          tabIndex={-1}
          aria-label="MAESTRA diligenciada por el proveedor"
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button variant={report ? "outline" : "primary"} onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
          {upload.isPending && !report ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
          {file ? "Otro archivo" : "Elegir archivo .xlsx"}
        </Button>
        {file && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-text-secondary">
            <FileSpreadsheet className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{file.name}</span>
          </span>
        )}
      </div>

      <SupportPicker file={support} onChange={chooseSupport} onProblem={setLocalError} disabled={upload.isPending} />
      {support && report && !report.blocked && report.lines.length === 0 && (
        <p className="text-[13px] text-text-secondary">
          El archivo no trae alzas, así que no se crea solicitud y el soporte no se guarda: el soporte va con la solicitud.
        </p>
      )}

      <Field label="Nota para la revisión" htmlFor={noteId} optional>
        <Textarea id={noteId} value={note} maxLength={500} rows={2} onChange={(event) => setNote(event.target.value)} />
      </Field>

      <DialogError message={error} />
      {upload.isPending && !report && <div className="h-24 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Leyendo el archivo" />}
      {report && <Report report={report} />}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={apply} disabled={!canApply}>
          {upload.isPending && report ? "Guardando…" : report && report.lines.length === 0 && report.novelties.length > 0 ? "Guardar novedades" : "Crear solicitud"}
        </Button>
      </DialogFooter>
    </div>
  );
}

const tableHead = "sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary";

function Report({ report }: { report: IncreaseUploadReport }) {
  const lines = report.lines.length;
  return (
    <section className="space-y-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        {report.blocked ? (
          <Badge tone="danger">Nada que cargar</Badge>
        ) : report.applied ? (
          <Badge tone="success">Cargada</Badge>
        ) : (
          <Badge tone="info">Lectura sin guardar</Badge>
        )}
        <span className="text-sm text-text-secondary">
          {numberFormat.format(report.rows_read)} filas leídas · {numberFormat.format(lines)} con costo nuevo
          {report.novelties.length > 0 && <> · {numberFormat.format(report.novelties.length)} novedades</>}
          {report.issues.length > 0 && <> · {numberFormat.format(report.issues.length)} con problemas</>}
        </span>
      </div>
      {report.blocked ? (
        <p className="text-sm">Ninguna fila se puede guardar: corrige el archivo y vuelve a elegirlo.</p>
      ) : (
        report.issues.length > 0 && (
          <p className="text-sm">
            Se {report.applied ? "cargaron" : "cargan"} {numberFormat.format(lines)} {lines === 1 ? "línea" : "líneas"} y{" "}
            {numberFormat.format(report.issues.length)} {report.issues.length === 1 ? "fila queda" : "filas quedan"} por fuera, con su
            problema abajo.
          </p>
        )
      )}
      {!report.blocked && lines === 0 && report.novelties.length === 0 && <p className="text-sm">Ninguna fila trae costo nuevo: no hay nada que revisar.</p>}
      {report.issues.length > 0 && (
        <div className="max-h-56 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">Filas que quedan por fuera, con su problema</caption>
            <thead className={tableHead}>
              <tr>
                <th scope="col" className="px-3 py-1.5 text-right">Fila</th>
                <th scope="col" className="px-3 py-1.5">Referencia</th>
                <th scope="col" className="px-3 py-1.5">Problema</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.issues.map((issue, index) => (
                <tr key={`${issue.row_number}-${index}`}>
                  <td className="px-3 py-1 align-top text-right tabular-nums">{issue.row_number}</td>
                  <td className="px-3 py-1 align-top">
                    <span className="font-mono">{issue.sku ?? "—"}</span>
                    {issue.description && <span className="block text-xs text-text-secondary">{issue.description}</span>}
                  </td>
                  <td className="px-3 py-1 align-top">{issue.problem}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {report.novelties.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-medium">
            Novedades del proveedor
            {report.applied && report.novelties_recorded > 0 && (
              <span className="font-normal text-text-secondary"> · {numberFormat.format(report.novelties_recorded)} guardadas</span>
            )}
          </h3>
          <p className="text-xs text-text-secondary">
            Referencias inactivas y filas que el proveedor marcó (DESCONTINUADO…). No son alzas: {report.applied ? "quedaron" : "quedan"} en
            Novedades de proveedor.
          </p>
          <div className="max-h-56 overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">Novedades del proveedor en la MAESTRA</caption>
              <thead className={tableHead}>
                <tr>
                  <th scope="col" className="px-3 py-1.5 text-right">Fila</th>
                  <th scope="col" className="px-3 py-1.5">Referencia</th>
                  <th scope="col" className="px-3 py-1.5">Novedad</th>
                  <th scope="col" className="px-3 py-1.5">Observación</th>
                  <th scope="col" className="px-3 py-1.5">Estado del ítem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.novelties.map((novelty, index) => (
                  <tr key={`${novelty.sku}-${index}`}>
                    <td className="px-3 py-1 align-top text-right tabular-nums">{novelty.row_number ?? "—"}</td>
                    <td className="px-3 py-1 align-top">
                      <span className="font-mono">{novelty.sku}</span>
                      {novelty.description && <span className="block text-xs text-text-secondary">{novelty.description}</span>}
                    </td>
                    <td className="px-3 py-1 align-top">{novelty.kind_label}</td>
                    <td className="px-3 py-1 align-top">{novelty.observation ?? "—"}</td>
                    <td className="px-3 py-1 align-top">{novelty.item_state ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {report.lines.length > 0 && (
        <div className="max-h-96 overflow-auto">
          <IncreaseLinesTable lines={report.lines} caption="Referencias que trae el archivo" showRow />
        </div>
      )}
    </section>
  );
}
