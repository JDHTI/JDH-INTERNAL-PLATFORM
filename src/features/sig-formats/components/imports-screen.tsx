"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, FileSpreadsheet, History, Loader2, Lock, RotateCw, Upload } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Alert } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field } from "@/shared/components/ui/field";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { formatIso, toIso } from "@/shared/lib/iso-date";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import {
  useAreaFormat,
  useImports,
  usePreviewImport,
  useRunImport,
  useUploadTemplate,
} from "../hooks/use-sig-formats";
import { formatDateTime, formatPath, formatScore, inspectionPath, versionLine } from "../lib/format";
import type { Format, ImportPreview, ImportResult } from "../types/sig-formats.types";
import { FormatError, FormatSkeleton } from "./format-states";

/**
 * The area's management of a format: the historical workbooks loaded into the platform (read first,
 * then confirmed) and the original sheet each version exports on.
 */
export default function ImportsScreen({ area, slug }: { area: string; slug: string }) {
  const found = useAreaFormat(area, slug);
  useBreadcrumbLabel(formatPath(area, slug), found.status === "ready" ? found.format.short_name : undefined);
  useBreadcrumbLabel(`${formatPath(area, slug)}/historicos`, "Históricos y original");

  if (found.status === "pending") return <FormatSkeleton />;
  if (found.status === "error") return <FormatError error={found.error} onRetry={found.refetch} area={area} />;
  if (!found.format.can_manage) {
    return (
      <StatePanel
        icon={Lock}
        title="La carga de históricos es de la gestión de formatos"
        action={
          <Link href={formatPath(area, slug)} className={buttonVariants({ variant: "outline" })}>
            Volver al formato
          </Link>
        }
      >
        Pide el permiso «Gestión de formatos» al líder del área.
      </StatePanel>
    );
  }

  const data = found.format;
  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight max-md:text-xl">
          {data.kind === "indicador" ? "Formato original" : "Históricos y original"} · {data.short_name}
        </h1>
        <p className="tabular text-sm text-text-secondary">{versionLine(data.code, data.version, data.issued_on)}</p>
      </header>
      {/* Wide screens: the load, which grows with its preview table, beside the original sheet. */}
      <div className="space-y-8 xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-6 xl:space-y-0">
        {data.can_import ? (
          <HistoryLoad area={area} format={data} />
        ) : data.kind === "indicador" ? (
          <p className="rounded-lg bg-canvas-subtle p-3 text-sm">
            El indicador no carga históricos: se calcula con los aforos. Carga el Excel de cada aforo y sus kilos entran aquí.
          </p>
        ) : (
          <p className="rounded-lg bg-canvas-subtle p-3 text-sm">Este formato todavía no tiene lectura de su Excel histórico.</p>
        )}
        <TemplateUpload format={data} />
      </div>
    </div>
  );
}

function FilePicker({
  id,
  file,
  onFile,
  disabled,
}: {
  id: string;
  file: File | null;
  onFile: (file: File | null) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input
        ref={ref}
        id={id}
        type="file"
        accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          onFile(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />
      <Button variant="outline" className="max-md:h-11" onClick={() => ref.current?.click()} disabled={disabled}>
        <FileSpreadsheet aria-hidden="true" />
        {file ? "Cambiar archivo" : "Elegir el Excel"}
      </Button>
      <span className="min-w-0 truncate text-sm text-text-secondary">{file ? file.name : "Ningún archivo elegido."}</span>
    </div>
  );
}

const WEEK_START = {
  label: "Primer día de la semana de la planilla",
  hint: "Cada día se cuenta desde ahí.",
};

/**
 * Sheets of a period, where the default date is not the row's own: the API counts every day of the
 * sheet from it. Any other date would load the whole week shifted, without an error.
 */
const SHEET_START: Record<string, { label: string; hint: string } | undefined> = {
  "P.26.F.05": WEEK_START,
  "P.32.F.01": WEEK_START,
  "P.33.F.01": { label: "Lunes de la semana 1 de la planilla", hint: "Las demás semanas se cuentan desde ahí." },
};

/**
 * Read, then load: the workbook is read without saving and shows one row per inspection it would
 * create, with the ones it would skip and why. A missing date can take a default. Loading the same
 * file twice is refused (409).
 */
function HistoryLoad({ area, format }: { area: string; format: Format }) {
  const [file, setFile] = useState<File | null>(null);
  const [fallbackDate, setFallbackDate] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const preview = usePreviewImport(format.slug);
  const run = useRunImport(format.slug);
  const imports = useImports(format.slug, true);
  const report: ImportPreview | undefined = preview.data;
  const sheetStart = SHEET_START[format.code];
  const dateProblems = report?.rows.filter((row) => row.error && row.inspected_on === null).length ?? 0;

  const read = (nextFile: File, date: string) => {
    setResult(null);
    run.reset();
    preview.mutate({ file: nextFile, fallbackDate: date });
  };

  return (
    <section aria-labelledby="historicos" className="space-y-4">
      <div className="space-y-1">
        <h2 id="historicos" className="text-xl font-semibold tracking-tight">
          Cargar un Excel histórico
        </h2>
        <p className="max-w-prose text-sm text-text-secondary">
          El archivo se parte en inspecciones como se registran en la plataforma (una planilla semanal o de turnos da varias), cada
          una con su fecha. Primero se lee sin guardar; revisa las filas y confirma.
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
        <FilePicker
          id="historico-archivo"
          file={file}
          disabled={preview.isPending || run.isPending}
          onFile={(next) => {
            setFile(next);
            setFallbackDate("");
            if (next) read(next, "");
            else preview.reset();
          }}
        />

        {preview.isPending && (
          <p className="flex items-center gap-2 text-sm text-text-secondary" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Leyendo el archivo…
          </p>
        )}
        {preview.isError && <Alert severity="danger">{errorMessage(preview.error)}</Alert>}

        {report && !preview.isPending && (
          <div className="space-y-4">
            <p className="text-sm">
              <span className="font-semibold tabular">{report.loadable}</span> de <span className="tabular">{report.rows.length}</span>{" "}
              {report.rows.length === 1 ? "inspección se puede cargar" : "inspecciones se pueden cargar"}, con la versión {report.version}
              {report.source_version && report.source_version !== report.version ? ` (el archivo dice versión ${report.source_version})` : ""}.
            </p>

            {report.issues.length > 0 && (
              <Alert severity="warning">
                <ul className="list-disc space-y-1 pl-4">
                  {report.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              </Alert>
            )}

            {(dateProblems > 0 || fallbackDate) && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="sm:w-80">
                  <Field
                    label={sheetStart?.label ?? "Fecha para las filas sin fecha"}
                    htmlFor="historico-fecha"
                    optional
                    hint={`${dateProblems} ${dateProblems === 1 ? "fila no tiene" : "filas no tienen"} una fecha legible.${sheetStart ? ` ${sheetStart.hint}` : ""}`}
                  >
                    <DatePicker id="historico-fecha" value={fallbackDate} onChange={setFallbackDate} max={toIso(new Date())} clearable className="max-md:h-11" />
                  </Field>
                </div>
                <Button variant="outline" className="max-md:h-11" disabled={!file} onClick={() => file && read(file, fallbackDate)}>
                  <RotateCw aria-hidden="true" />
                  Leer de nuevo con la fecha
                </Button>
              </div>
            )}

            <PreviewRows report={report} />

            {run.isError && (
              <Alert severity="danger">
                {run.error instanceof ApiError && run.error.status === 409
                  ? `${errorMessage(run.error)} Este archivo ya se cargó en el formato.`
                  : errorMessage(run.error)}
              </Alert>
            )}
            {!result && (
              <Button
                size="lg"
                className="max-md:h-11 max-md:w-full"
                disabled={report.loadable === 0 || run.isPending || !file}
                onClick={() =>
                  file &&
                  run.mutate(
                    { file, fallbackDate },
                    {
                      onSuccess: (done) => {
                        setResult(done);
                        toast.success(`${done.created} ${done.created === 1 ? "inspección cargada" : "inspecciones cargadas"}.`);
                      },
                    }
                  )
                }
              >
                {run.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
                Cargar {report.loadable} {report.loadable === 1 ? "inspección" : "inspecciones"}
              </Button>
            )}
          </div>
        )}

        {result && (
          <Alert severity="success">
            Se cargaron {result.created} {result.created === 1 ? "inspección" : "inspecciones"}
            {result.skipped > 0 ? ` y se omitieron ${result.skipped}` : ""}.{" "}
            {result.inspections.length > 0 && (
              <>
                La primera es{" "}
                <Link href={inspectionPath(area, result.inspections[0].id)} className="font-mono font-medium underline underline-offset-2">
                  {result.inspections[0].consecutive}
                </Link>
                .
              </>
            )}
          </Alert>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <History className="size-4 text-text-secondary" aria-hidden="true" />
          Cargas anteriores
        </h3>
        {imports.isPending ? (
          <TableSkeleton rows={3} label="Cargando las cargas anteriores" />
        ) : imports.isError ? (
          <StatePanel
            icon={AlertCircle}
            tone="danger"
            title="No se pudieron cargar las cargas anteriores"
            action={
              <Button variant="outline" onClick={() => imports.refetch()}>
                <RotateCw aria-hidden="true" />
                Reintentar
              </Button>
            }
          >
            {errorMessage(imports.error)}
          </StatePanel>
        ) : imports.data.length === 0 ? (
          <p className="text-sm text-text-secondary">Aún no se ha cargado ningún Excel histórico de este formato.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {imports.data.map((batch) => (
              <li key={batch.id} className="space-y-0.5 bg-surface px-3 py-2.5">
                <p className="truncate text-sm font-medium" title={batch.filename}>
                  {batch.filename}
                </p>
                <p className="text-[13px] text-text-secondary">
                  <span className="tabular">{batch.created}</span> {batch.created === 1 ? "cargada" : "cargadas"}
                  {batch.skipped > 0 && (
                    <>
                      , <span className="tabular">{batch.skipped}</span> {batch.skipped === 1 ? "omitida" : "omitidas"}
                    </>
                  )}{" "}
                  · {batch.imported_by_name ?? batch.imported_by_email} · {formatDateTime(batch.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PreviewRows({ report }: { report: ImportPreview }) {
  if (report.rows.length === 0) {
    return <p className="text-sm text-text-secondary">El archivo no tiene inspecciones de este formato.</p>;
  }
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full text-sm">
          <thead className="bg-canvas-subtle text-left text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">
            <tr>
              <th scope="col" className="px-3 py-2">Hoja</th>
              <th scope="col" className="px-3 py-2">Inspección</th>
              <th scope="col" className="px-3 py-2 text-right">Fecha</th>
              <th scope="col" className="px-3 py-2">Sede</th>
              <th scope="col" className="px-3 py-2 text-right">Cumplimiento</th>
              <th scope="col" className="px-3 py-2 text-right">Hallazgos</th>
              <th scope="col" className="px-3 py-2">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {report.rows.map((row, index) => (
              <tr key={index} className="h-10">
                <td className="max-w-40 px-3 py-1">
                  <span className="block truncate" title={row.sheet}>{row.sheet}</span>
                </td>
                <td className="max-w-56 px-3 py-1">
                  <span className="block truncate" title={row.label}>{row.label}</span>
                </td>
                <td className="tabular px-3 py-1 text-right whitespace-nowrap">
                  {row.inspected_on ? formatIso(row.inspected_on) : <span className="text-text-secondary">Sin fecha</span>}
                </td>
                <td className="max-w-40 px-3 py-1">
                  <span className="block truncate">{row.site ?? <span className="text-text-secondary">Sin dato</span>}</span>
                </td>
                <td className="tabular px-3 py-1 text-right">{formatScore(row.score) ?? <span className="text-text-secondary">No aplica</span>}</td>
                <td className="tabular px-3 py-1 text-right">{row.bad_count}</td>
                <td className="px-3 py-1">
                  {row.error ? (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <Badge tone="warning">Se omite</Badge>
                      <span className="text-[13px] text-text-secondary">{row.error}</span>
                    </span>
                  ) : (
                    <Badge tone="success">Se carga</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border md:hidden">
        {report.rows.map((row, index) => (
          <li key={index} className="space-y-1 p-3">
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{row.label}</span>
              {row.error ? <Badge tone="warning">Se omite</Badge> : <Badge tone="success">Se carga</Badge>}
            </span>
            <span className="block text-[13px] text-text-secondary">
              {row.inspected_on ? formatIso(row.inspected_on) : "Sin fecha"} · {row.site ?? "Sin sede"} · Cumplimiento{" "}
              {formatScore(row.score) ?? "no aplica"}
            </span>
            {row.error && <span className="block text-[13px]">{row.error}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Another original for a version: it goes to the document manager of the format's area and exports use it from then on. */
function TemplateUpload({ format }: { format: Format }) {
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState(format.version);
  const upload = useUploadTemplate(format.slug);
  const current = format.versions.find((candidate) => candidate.version === version);

  return (
    <section aria-labelledby="original" className="space-y-4">
      <div className="space-y-1">
        <h2 id="original" className="text-xl font-semibold tracking-tight">
          Formato original
        </h2>
        <p className="max-w-prose text-sm text-text-secondary">
          El Excel vacío sobre el que se descarga cada inspección. Si el SIG actualiza la hoja sin cambiar sus campos, sube aquí el
          nuevo; queda en el gestor documental del área.
        </p>
      </div>
      <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
        {format.versions.length > 1 && (
          <div className="sm:w-64">
            <Field label="Versión" htmlFor="original-version">
              <Dropdown
                id="original-version"
                options={format.versions.map((candidate) => ({
                  value: candidate.version,
                  label: `Versión ${candidate.version}${candidate.is_current ? " (vigente)" : ""}`,
                }))}
                value={version}
                onValueChange={setVersion}
                className="max-md:h-11"
              />
            </Field>
          </div>
        )}
        <p className="text-sm">
          {current?.template_filename ? (
            <>
              Se usa <span className="font-medium">{current.template_filename}</span>, cargado por la gestión del área.
            </>
          ) : (
            "Se usa el original que trae la plataforma."
          )}
        </p>
        <FilePicker id="original-archivo" file={file} onFile={setFile} disabled={upload.isPending} />
        {upload.isError && <Alert severity="danger">{errorMessage(upload.error)}</Alert>}
        <Button
          variant="secondary"
          className="max-md:h-11 max-md:w-full"
          disabled={!file || upload.isPending}
          onClick={() =>
            file &&
            upload.mutate(
              { file, version },
              {
                onSuccess: () => {
                  toast.success(`El original de la versión ${version} quedó guardado.`);
                  setFile(null);
                },
              }
            )
          }
        >
          {upload.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
          Guardar como original de la versión {version}
        </Button>
      </div>
    </section>
  );
}
