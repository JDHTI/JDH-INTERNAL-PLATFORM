"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, CircleX, Download as DownloadIcon, TriangleAlert, Upload } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Badge, type BadgeTone } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogFooter } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Switch } from "@/shared/components/ui/switch";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import {
  useAddColumnsToProfile,
  useBulkLoad,
  useCalcMethodLabel,
  useFormSchema,
  useKindLabel,
  useProfile,
  useSupportCatalogs,
} from "../hooks/use-supports";
import { formatDay, formatPct, formatPublishFrom, formatSupplierValue } from "../lib/format";
import { downloadBulkErrors, downloadBulkExport, downloadBulkTemplate } from "../services/supports.service";

import type { BulkLoadInput, BulkReport, BulkRowAction, ColumnMap, FormFieldSpec } from "../types/support.types";
import BasePicker, { SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import GlobalConfirmDialog from "./global-confirm-dialog";
import PromoCheck from "./promo-check";

/** The files offered: the template, by group, or the supplier's supports to validate. */
type Download = "corta" | "grupos" | "datos";

const NOT_USED = "";
// Template columns the form schema does not list (in_form=False), so their row errors still read in Spanish.
const TEMPLATE_ONLY_LABELS: Record<string, string> = { authorized_price: "Precio mínimo autorizado JDH" };
const count = (n: number, one: string, many: string) => `${n.toLocaleString("es-CO")} ${n === 1 ? one : many}`;

/** Everything the load writes: created, updated, expired as missing, and retired (crossed or Validación No). */
const changesOf = (report: BulkReport) => report.to_create + report.to_update + report.to_expire + (report.to_retire ?? 0);

/** Header -> field chosen on screen, turned into the API's field -> headers. */
function invert(extra: Record<string, string>): ColumnMap {
  const map: ColumnMap = {};
  for (const [header, field] of Object.entries(extra)) {
    if (field) map[field] = [...(map[field] ?? []), header];
  }
  return map;
}

/**
 * Bulk load of supports from the supplier's own file. It updates by key: each
 * row creates, updates or leaves a support as it is, and the stored ones the
 * file no longer brings can be closed. Always simulated first: the report lists
 * every error at once, and since the load is all or nothing, applying is
 * offered only when nothing is blocked and the simulation matches exactly what
 * would be sent. Headers nobody read can be mapped here, tried again, and kept
 * in the supplier's profile.
 */
export default function BulkLoad({ area }: { area: string }) {
  const id = useId();
  useBreadcrumbLabel(`/${area}/apoyos/carga`, "Carga masiva");
  const schema = useFormSchema().data;
  // The general «Mínimo apoyado por proveedor», for the template's hint (API #187).
  const generalMinimum = toNumber(useSupportCatalogs().data?.supplier_minimum ?? null);
  const bulk = useBulkLoad();
  const keepMapping = useAddColumnsToProfile();

  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const profile = useProfile(supplier?.value ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  // null follows the supplier's profile.
  const [promo, setPromo] = useState<boolean | null>(null);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [report, setReport] = useState<BulkReport | null>(null);
  const [reportKey, setReportKey] = useState<string | null>(null);
  const [applied, setApplied] = useState<BulkReport | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [template, setTemplate] = useState<{ pending: Download | null; error: string | null }>({
    pending: null,
    error: null,
  });
  const [mappingSaved, setMappingSaved] = useState(false);
  const [expireMissing, setExpireMissing] = useState(false);
  // On by default (Daniel, 2026-12-09): the right rows load and the wrong ones come back to fix.
  const [skipInvalid, setSkipInvalid] = useState(true);
  // Rows that create global supports (API #226): the file is written only once they are confirmed here.
  const [globalOpen, setGlobalOpen] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  // Rows with an end date before today load, but applying asks first (API #228).
  const [confirmExpired, setConfirmExpired] = useState(false);

  const labelOf = (field: string | null) =>
    field
      ? (schema?.fields.find((spec) => spec.name === field)?.label ?? TEMPLATE_ONLY_LABELS[field] ?? field)
      : "Fila completa";

  // Class, type, value, scope and dates come in each row of the template (or from the
  // supplier's profile); the only value asked for the whole load is the promotional warehouses
  // (group 23): the profile's choice until the person ticks or unticks it. Sent only when it says
  // something the API would not assume (its default is «no»).
  const profilePromo = profile.data?.defaults?.promo_warehouses === "true";
  const promoValue = promo ?? profilePromo;
  const loadDefaults: Record<string, string> = promoValue || profilePromo ? { promo_warehouses: String(promoValue) } : {};
  const columnMap = invert(extra);
  // The sheet (the profile's or the first with headers), a row crossing a stored support (an
  // error) and the per-customer upload are left to the API's defaults: the only choice is closing
  // the missing ones.
  const inputKey = file
    ? JSON.stringify([file.name, file.size, file.lastModified, supplier?.value ?? null, loadDefaults, columnMap, expireMissing, skipInvalid])
    : null;
  const fresh = report !== null && inputKey === reportKey;
  const changes = report ? changesOf(report) : 0;
  const canApply = fresh && !report.blocked && changes > 0;
  const globalRows = report?.global_rows ?? 0;
  const expiredRows = report?.expired_rows ?? 0;

  const input = (apply: boolean, confirmGlobal: boolean): BulkLoadInput => ({
    file: file!,
    apply,
    supplierCode: supplier?.value ?? null,
    sheet: null,
    defaults: loadDefaults,
    columnMap,
    expireMissing,
    onOverlap: null,
    groups: false,
    skipInvalid,
    confirmGlobal,
  });

  const run = (apply: boolean, confirmGlobal = false) => {
    if (!file) return;
    setRequestError(null);
    setGlobalError(null);
    const key = inputKey;
    bulk.mutate(input(apply, confirmGlobal), {
      onSuccess: (result) => {
        if (result.applied) {
          setGlobalOpen(false);
          setApplied(result);
          return;
        }
        // An apply that came back blocked (the data changed since the simulation) shows its errors like one.
        setReport(result);
        setReportKey(key);
        setMappingSaved(false);
        // Global rows are confirmed before applying: shown right after the simulation, and again
        // if an apply came back asking for it.
        setGlobalOpen((result.global_rows ?? 0) > 0 && !result.blocked && changesOf(result) > 0);
      },
      onError: (failure) => {
        if (confirmGlobal) setGlobalError(errorMessage(failure));
        else setRequestError(errorMessage(failure));
      },
    });
  };

  const restart = () => {
    setFile(null);
    setFileInputKey((value) => value + 1);
    setReport(null);
    setReportKey(null);
    setApplied(null);
    setExtra({});
    setExpireMissing(false);
    setSkipInvalid(true);
    setRequestError(null);
    setGlobalOpen(false);
    setGlobalError(null);
  };

  // Every file is the supplier's: no template, of any kind, is handed out without one.
  const download = async (kind: Download) => {
    if (!supplier) return;
    setTemplate({ pending: kind, error: null });
    try {
      if (kind === "datos") await downloadBulkExport(supplier.value);
      else await downloadBulkTemplate(supplier.value, { full: false, groups: kind === "grupos" });
      setTemplate({ pending: null, error: null });
    } catch (failure) {
      setTemplate({ pending: null, error: errorMessage(failure) });
    }
  };

  if (applied) {
    const left = applied.excluded_rows ?? 0;
    return (
      <StatePanel
        icon={applied.with_conflicts > 0 || left > 0 ? TriangleAlert : CircleCheck}
        title={left > 0 ? "Carga aplicada, con filas por fuera" : "Carga aplicada"}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/${area}/apoyos`} className={buttonVariants({ variant: "primary", className: "max-sm:h-11" })}>
              Ir al maestro de apoyos
            </Link>
            <Button variant="outline" onClick={restart} className="max-sm:h-11">
              Cargar otro archivo
            </Button>
          </div>
        }
      >
        <p>{appliedSummary(applied)} Hoja {applied.sheet} del archivo {file?.name}.</p>
        {(applied.global_rows ?? 0) > 0 && (
          <p className="mt-1">
            {count(applied.global_rows ?? 0, "fila creó un apoyo global confirmado", "filas crearon apoyos globales confirmados")}: búscalos
            en el maestro con el filtro Alcance.
          </p>
        )}
        {left > 0 && (
          <div className="mt-2 space-y-2">
            <p>
              Se {(applied.rows_to_apply ?? 0) === 1 ? "cargó" : "cargaron"} {count(applied.rows_to_apply ?? 0, "fila", "filas")} y{" "}
              {count(left, "fila con error quedó", "filas con error quedaron")} por fuera, sin tocar el maestro.
              {applied.expire_missing_skipped && " Por eso no se venció ningún ausente."}
              {applied.has_errors_file && " Descarga las filas con error, corrígelas y súbelas de nuevo aquí."}
            </p>
            {applied.has_errors_file && applied.job_id && (
              <div className="flex justify-center">
                <ErrorsDownload jobId={applied.job_id} />
              </div>
            )}
          </div>
        )}
        {applied.load_id && (
          <p className="mt-1">
            Id de la carga: <span className="break-all font-mono text-[13px]">{applied.load_id}</span>. Cada apoyo que tocó la
            lleva en su trazabilidad.
          </p>
        )}
        {applied.costs_assigned !== undefined && (
          <p className="mt-1">
            {(applied.costs_missing ?? 0) > 0
              ? `${count(applied.costs_assigned, "apoyo quedó", "apoyos quedaron")} con su costo del DWH; ${count(applied.costs_missing ?? 0, "no tiene", "no tienen")} costo en el DWH y ${(applied.costs_missing ?? 0) === 1 ? "queda" : "quedan"} sin cifras hasta que lo tenga.`
              : `${count(applied.costs_assigned, "apoyo quedó", "apoyos quedaron")} con su costo del DWH.`}
          </p>
        )}
        <p className="mt-1">
          {applied.publish_not_before
            ? `Es una carga grande: se publicará en el DWH desde ${formatPublishFrom(applied.publish_not_before)}, fuera de las horas del ETL.`
            : "Los cambios ya están en la cola de publicación del DWH."}
        </p>
        {applied.with_conflicts > 0 && (
          <p className="mt-1">
            {count(applied.with_conflicts, "apoyo se solapa", "apoyos se solapan")} con otros de la misma regla y
            periodo. Se guardaron igual: revísalos en el maestro con el filtro Con conflictos.
          </p>
        )}
      </StatePanel>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-5 rounded-lg border border-border p-4" aria-labelledby={`${id}-file`}>
        <h2 id={`${id}-file`} className="text-base font-semibold">Archivo</h2>

        <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <BasePicker
              config={{ ...SUPPLIER_PICKER, label: "Proveedor" }}
              selected={supplier}
              onSelect={setSupplier}
              onClear={() => setSupplier(null)}
            />
            <p className="text-[13px] text-text-secondary" aria-live="polite">
              {!supplier
                ? "Elígelo para descargar las plantillas, y si el archivo no trae la columna Cod. Proveedor. Si tiene perfil, el archivo se lee con él."
                : profile.isFetching
                  ? "Buscando el perfil del proveedor."
                  : profile.data
                    ? "Tiene perfil: el archivo se lee con sus valores por defecto y sus columnas."
                    : "No tiene perfil: el archivo se lee con los encabezados de la plantilla."}
            </p>
          </div>
          <div className="space-y-1.5">
            <span id={`${id}-templates`} className="block text-[13px] font-medium">Plantilla</span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${id}-templates`} aria-describedby={`${id}-templates-hint`}>
              <Button variant="outline" onClick={() => download("corta")} disabled={!supplier || template.pending !== null} className="max-sm:h-11">
                <DownloadIcon aria-hidden="true" />
                {template.pending === "corta" ? "Descargando" : "Plantilla"}
              </Button>
              <Button variant="outline" onClick={() => download("grupos")} disabled={!supplier || template.pending !== null} className="max-sm:h-11">
                {template.pending === "grupos" ? "Descargando" : "Plantilla por grupo"}
              </Button>
              <Button variant="outline" onClick={() => download("datos")} disabled={!supplier || template.pending !== null} className="max-sm:h-11">
                {template.pending === "datos" ? "Descargando" : "Descargar con datos"}
              </Button>
            </div>
            {template.error ? (
              <p role="alert" className="text-[13px] text-danger">{template.error}</p>
            ) : (
              <div id={`${id}-templates-hint`} className="space-y-1 text-[13px] text-text-secondary">
                <p>
                  {supplier
                    ? `La plantilla sigue el perfil del proveedor, con listas para clase, tipo y unidad, y fechas dd/mm/aaaa. Por grupo cambia el cliente por el grupo empresarial. Con datos trae los apoyos vigentes y programados de ${supplier.label} con las columnas Observaciones y Validación: marca Sí o No (el motivo de un No va en Observaciones) y vuelve a subir el archivo aquí.`
                    : "Elige el proveedor para descargar cualquier plantilla."}
                </p>
                {/* Margin columns are read in points; a cell formatted as % as it shows (API #170). */}
                <p>
                  Los márgenes se escriben en puntos: 15 es 15 %, 0,5 es 0,5 % y -5 es -5 %. En la plantilla esas columnas ya
                  tienen formato %: revisa que el porcentaje que ves sea el margen.
                </p>
                {/* API #187: the guaranteed margin is the value; its own column is gone and the supplier minimum is optional. */}
                <p>
                  En el % Margen Garantizado, el Valor apoyo es el margen garantizado óptimo (18 es 18 %); ya no hay columna
                  «Margen garantizado». El Margen mínimo garantizado proveedor es opcional: vacío toma el Mínimo apoyado por
                  proveedor del Ajuste de criterios
                  {generalMinimum !== null ? ` (${formatPct(generalMinimum)})` : ""}. Puede ser 0 o negativo y debe quedar por
                  debajo del margen garantizado óptimo.
                </p>
                {/* API #221: the minimum price has its own template column; a file with it in Valor apoyo still loads. */}
                <p>
                  En el Precio mínimo autorizado, el precio va en la columna «Precio mínimo autorizado JDH»: en pesos, sin IVA,
                  por la Unidad valor (Unidad o Caja), con SKU JDH. Un archivo que lo trae en Valor apoyo se sigue leyendo.
                </p>
              </div>
            )}
          </div>

          {/* The native picker's button speaks the browser's language; this one speaks Spanish. */}
          <div className="space-y-1.5">
            <span id={`${id}-file-label`} className="block text-[13px] font-medium">Archivo del proveedor</span>
            <div className="flex min-w-0 items-center gap-3">
              <Button variant="outline" onClick={() => fileRef.current?.click()} aria-describedby={`${id}-file-label ${id}-file-name`} className="max-sm:h-11">
                <Upload aria-hidden="true" /> {file ? "Cambiar archivo" : "Elegir archivo"}
              </Button>
              <span id={`${id}-file-name`} className={cn("min-w-0 truncate text-sm", !file && "text-text-secondary")}>
                {file ? file.name : "Ningún archivo elegido"}
              </span>
            </div>
            <input
              key={fileInputKey}
              ref={fileRef}
              type="file"
              accept=".xlsx,.xlsm,.csv"
              aria-labelledby={`${id}-file-label`}
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            {/* The API's limits (API #162, 2026-12-04; they were 10 MB and 10.000 rows). */}
            <p className="text-[13px] text-text-secondary">Excel (.xlsx, .xlsm) o CSV, hasta 20 MB y 20.000 filas.</p>
          </div>
        </div>

        <PromoCheck
          checked={promoValue}
          onChange={setPromo}
          label="Incluir bodegas promocionales (grupo 23)"
          hint="Marcado, los apoyos del archivo también aplican en pedidos desde las bodegas promocionales. Sin marcar, esos pedidos van al costo de la bodega, sin el apoyo: para clientes o proveedores que no admiten doble apoyo (promoción y apoyo a la vez)."
        />

        <div className="space-y-4 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Cómo actualiza el maestro</h3>
          <p className="text-[13px] text-text-secondary">
            Cada fila se busca por su llave (proveedor, NIT, SKU JDH y fecha de inicio): crea el apoyo si no existe y
            lo actualiza si ya existe, cambiando solo las columnas que trae el archivo. Una columna que no venga
            conserva lo guardado. El SKU Proveedor se toma del maestro de productos; solo sirve para encontrar el SKU
            JDH cuando la fila no lo trae. Una fila con Grupo Empresarial y sin NIT crea un apoyo por cada cliente
            activo del grupo. Si el archivo trae la columna Validación, Sí carga la fila, No vence ayer el apoyo
            guardado con la observación de la fila, y vacío deja la fila sin tocar. Una fila que se cruza con un apoyo
            guardado de otra fecha de inicio sale como error.
          </p>

          <div className="flex items-start gap-3">
            <Switch
              checked={skipInvalid}
              onCheckedChange={setSkipInvalid}
              aria-labelledby={`${id}-skip-label`}
              aria-describedby={`${id}-skip-help`}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <span id={`${id}-skip-label`} onClick={() => setSkipInvalid((value) => !value)} className="block cursor-pointer text-sm font-medium">
                Subir solo las filas correctas
              </span>
              <p id={`${id}-skip-help`} className="max-w-prose text-[13px] text-text-secondary">
                {skipInvalid
                  ? "Las filas con error quedan por fuera, con su motivo, y el resto se carga. Después puedes descargar solo las filas con error para corregirlas y subirlas de nuevo."
                  : "Apagado, la carga es todo o nada: con una sola fila con error no se guarda ninguna."}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Switch
              checked={expireMissing}
              onCheckedChange={setExpireMissing}
              aria-labelledby={`${id}-expire-label`}
              aria-describedby={`${id}-expire-help`}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <span
                id={`${id}-expire-label`}
                onClick={() => setExpireMissing((value) => !value)}
                className="block cursor-pointer text-sm font-medium"
              >
                Vencer los apoyos que ya no vienen
              </span>
              <p id={`${id}-expire-help`} className="max-w-prose text-[13px] text-text-secondary">
                Los apoyos vigentes del mismo proveedor y clase que el archivo no trae se cierran el día anterior a la
                carga. Nada se borra. Los que aún no empiezan solo se reportan.
                {skipInvalid && " Si alguna fila queda por fuera por error, no se vence ninguno: esa fila parecería ausente."}
              </p>
            </div>
          </div>
        </div>

        {requestError && (
          <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">
            {requestError}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            variant={fresh ? "outline" : "primary"}
            onClick={() => run(false)}
            disabled={!file || bulk.isPending}
            className="max-sm:h-11"
          >
            {bulk.isPending && !bulk.variables?.apply ? "Simulando" : report ? "Volver a simular" : "Simular carga"}
          </Button>
          <p className="text-[13px] text-text-secondary" aria-live="polite">
            {/* The load runs in the background (API #166): a big file takes minutes, not a 504. */}
            {bulk.isPending
              ? "Procesando el archivo. Un maestro grande puede tardar unos minutos: deja esta pantalla abierta."
              : "La simulación no guarda nada."}
          </p>
        </div>
      </section>

      {report && (
        <Report
          report={report}
          fresh={fresh}
          expireMissing={expireMissing}
          labelOf={labelOf}
          fields={schema?.fields ?? []}
          extra={extra}
          onMap={(header, field) => {
            setExtra((current) => ({ ...current, [header]: field }));
            setMappingSaved(false);
          }}
          supplier={supplier}
          onKeepMapping={() =>
            supplier &&
            keepMapping.mutate(
              { supplierCode: supplier.value, columnMap },
              { onSuccess: () => setMappingSaved(true), onError: (failure) => setRequestError(errorMessage(failure)) }
            )
          }
          keepingMapping={keepMapping.isPending}
          mappingSaved={mappingSaved}
          onShowGlobal={() => setGlobalOpen(true)}
          apply={
            canApply ? (
              // Global rows are confirmed first, then the expired ones; only then is the file applied.
              <Button
                onClick={() => (globalRows > 0 ? setGlobalOpen(true) : expiredRows > 0 ? setConfirmExpired(true) : run(true))}
                disabled={bulk.isPending}
                className="max-sm:h-11"
              >
                {bulk.isPending && bulk.variables?.apply ? "Aplicando" : "Aplicar la carga"}
              </Button>
            ) : null
          }
        />
      )}

      <GlobalConfirmDialog
        items={globalOpen && report ? (report.global_preview ?? []) : null}
        total={globalRows}
        mode="carga"
        pending={bulk.isPending}
        error={globalError}
        canConfirm={canApply}
        onCancel={() => {
          setGlobalOpen(false);
          setGlobalError(null);
        }}
        onConfirm={() => {
          if (expiredRows > 0) {
            setGlobalOpen(false);
            setConfirmExpired(true);
          } else run(true, true);
        }}
      />
      {report && (
        <Dialog open={confirmExpired} onOpenChange={setConfirmExpired} title="Estos apoyos están vencidos" narrow>
          <p className="text-sm">
            {count(report.expired_rows ?? 0, "fila crea o cambia", "filas crean o cambian")} un apoyo con fecha fin anterior a
            hoy ({expiredRowsText(report)}). Quedan en la plataforma como vencidos, para el seguimiento. ¿Quieres subirlos
            igualmente?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmExpired(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setConfirmExpired(false);
                // Reached past the global confirmation when the file has global rows.
                run(true, globalRows > 0);
              }}
            >
              Subir igualmente
            </Button>
          </DialogFooter>
        </Dialog>
      )}
    </div>
  );
}

/** «fila 3» or «filas 3, 8, 15…»: the first numbers, with an ellipsis when there are more. */
function expiredRowsText(report: BulkReport): string {
  const numbers = report.expired_row_numbers ?? [];
  if (numbers.length === 0) return "revisa la columna de fecha fin";
  const shown = numbers.slice(0, 12).map((n) => n.toLocaleString("es-CO"));
  const more = (report.expired_rows ?? numbers.length) > shown.length;
  return `${numbers.length === 1 && !more ? "fila" : "filas"} ${shown.join(", ")}${more ? "…" : ""}`;
}

function Report({
  report,
  fresh,
  expireMissing,
  labelOf,
  fields,
  extra,
  onMap,
  supplier,
  onKeepMapping,
  keepingMapping,
  mappingSaved,
  onShowGlobal,
  apply,
}: {
  report: BulkReport;
  fresh: boolean;
  expireMissing: boolean;
  labelOf: (field: string | null) => string;
  fields: FormFieldSpec[];
  extra: Record<string, string>;
  onMap: (header: string, field: string) => void;
  supplier: AutocompleteOption | null;
  onKeepMapping: () => void;
  keepingMapping: boolean;
  mappingSaved: boolean;
  onShowGlobal: () => void;
  apply: React.ReactNode;
}) {
  const id = useId();
  const calcMethodLabel = useCalcMethodLabel();
  const kindLabel = useKindLabel();
  const changes = changesOf(report);
  const excluded = report.excluded_rows ?? 0;
  const v2 = report.to_retire !== undefined;
  const mapped = Object.entries(report.mapped_columns);
  const chosen = Object.values(extra).filter(Boolean).length;
  const fieldOptions = [{ value: NOT_USED, label: "No usar" }, ...fields.map((spec) => ({ value: spec.name, label: spec.label }))];

  return (
    <section className={cn("space-y-6", !fresh && "opacity-60")} aria-labelledby={`${id}-title`}>
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="text-base font-semibold">Resultado de la simulación</h2>
        <p className="text-sm text-text-secondary">
          Hoja {report.sheet}, encabezados en la fila {report.header_row}.{" "}
          {count(report.rows_read, "fila leída", "filas leídas")}: {count(report.valid, "válida", "válidas")} y{" "}
          {count(report.invalid, "con errores", "con errores")}.
          {report.profile_used && " Se leyó con el perfil del proveedor."}
          {(report.skipped ?? 0) > 0 &&
            ` ${count(report.skipped ?? 0, "fila quedó", "filas quedaron")} sin tocar porque su Validación está vacía.`}
          {(report.group_supports ?? 0) > 0 &&
            ` Los grupos empresariales dan ${count(report.group_supports ?? 0, "apoyo", "apoyos")}, uno por cliente.`}
        </p>
      </div>

      {!fresh ? (
        <p role="status" className="rounded-md bg-canvas-subtle px-3 py-2 text-sm">
          Cambiaste el archivo, el proveedor, el mapeo, las bodegas promocionales, lo que se hace con los ausentes o
          la opción de subir solo las filas correctas. Vuelve a simular antes de aplicar.
        </p>
      ) : report.blocked ? (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">
          <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {report.skip_invalid
            ? "Ninguna fila se puede cargar: todas tienen errores. Corrige el archivo y vuelve a simular."
            : "No se guardará ninguna fila mientras haya errores: la carga es todo o nada. Corrige el archivo y vuelve a simular, o activa «Subir solo las filas correctas»."}
        </p>
      ) : report.valid === 0 ? (
        <p role="status" className="rounded-md bg-canvas-subtle px-3 py-2 text-sm">
          El archivo no tiene filas para cargar debajo de los encabezados.
        </p>
      ) : changes === 0 ? (
        <p role="status" className="rounded-md bg-canvas-subtle px-3 py-2 text-sm">
          {excluded > 0
            ? `No hay nada que guardar: las filas correctas dicen lo mismo que el maestro y ${count(excluded, "fila con error queda", "filas con error quedan")} por fuera.`
            : `Sin errores, pero no hay nada que guardar: el archivo dice lo mismo que el maestro${report.missing > 0 && !expireMissing ? " y los ausentes no se vencen" : ""}.`}
        </p>
      ) : (
        <div
          className={cn(
            "flex flex-col gap-3 rounded-md px-3 py-2 sm:flex-row sm:items-center sm:justify-between",
            excluded > 0 ? "bg-warning-surface" : "bg-success-surface"
          )}
        >
          <p role="status" className={cn("flex items-start gap-2 text-sm", excluded > 0 ? "text-warning" : "text-success")}>
            {excluded > 0 ? (
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {excluded > 0
                ? `Se cargan ${count(report.rows_to_apply ?? report.valid, "fila", "filas")}; ${count(excluded, "fila con error queda", "filas con error quedan")} por fuera.`
                : "Sin errores."}{" "}
              {appliedSummary(report, true)}
            </span>
          </p>
          {apply}
        </div>
      )}
      {fresh && (report.global_rows ?? 0) > 0 && (
        <div className="flex flex-col gap-3 rounded-md bg-warning-surface px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="flex items-start gap-2 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              {count(report.global_rows ?? 0, "fila crea un apoyo global", "filas crean apoyos globales")}, sin cliente o sin
              referencia. La carga se guarda solo cuando las confirmas.
            </span>
          </p>
          <Button variant="outline" size="sm" onClick={onShowGlobal} className="shrink-0 max-sm:h-11">
            Revisar filas globales
          </Button>
        </div>
      )}
      {fresh && report.expire_missing_skipped && (
        <p role="status" className="rounded-md bg-canvas-subtle px-3 py-2 text-sm">
          Como hay filas por fuera, esta carga no vence ningún ausente: una fila con error parecería ausente.
        </p>
      )}
      {fresh && !report.blocked && (report.expired_rows ?? 0) > 0 && (
        <p role="status" className="flex items-start gap-2 rounded-md bg-warning-surface px-3 py-2 text-sm text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {count(report.expired_rows ?? 0, "fila tiene", "filas tienen")} fecha fin anterior a hoy ({expiredRowsText(report)}):
          esos apoyos cargan como vencidos.
        </p>
      )}

      {(report.valid > 0 || (report.to_retire ?? 0) > 0) && (
        <dl
          className={cn(
            "grid divide-y divide-border rounded-lg border border-border sm:divide-x sm:divide-y-0",
            v2 ? "sm:grid-cols-6" : "sm:grid-cols-5"
          )}
        >
          <Figure label="Nuevos" value={report.to_create} />
          <Figure label="Se actualizan" value={report.to_update} detail="Misma llave, con cambios" />
          <Figure label="Sin cambio" value={report.unchanged} />
          <Figure label="Ausentes" value={report.missing} detail="Guardados que el archivo no trae" />
          <Figure
            label="Se vencen"
            value={report.to_expire}
            detail={expireMissing ? "Ausentes ya empezados" : report.missing > 0 ? "Vencer está apagado" : undefined}
          />
          {v2 && (
            <Figure label="Se retiran" value={report.to_retire ?? 0} detail="Cruzados o con Validación No" />
          )}
        </dl>
      )}

      {report.errors.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{excluded > 0 ? "Filas que quedan por fuera" : "Errores"}</h3>
            {report.has_errors_file && report.job_id && <ErrorsDownload jobId={report.job_id} />}
          </div>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="w-16 px-3 py-2 text-right">Fila</th>
                  <th scope="col" className="px-3 py-2">Campo</th>
                  <th scope="col" className="px-3 py-2">Qué corregir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.errors.map((error, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 text-right tabular-nums">{error.row_number}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{labelOf(error.field)}</td>
                    <td className="min-w-48 px-3 py-2">{error.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.errors_truncated && (
            <p className="text-[13px] text-text-secondary">
              Se muestran los primeros {report.errors.length} errores.{" "}
              {report.has_errors_file
                ? "El archivo de filas con error las trae todas."
                : "Corrígelos y vuelve a simular para ver el resto."}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Columnas leídas</h3>
          {mapped.length === 0 ? (
            <p className="text-sm text-text-secondary">Ninguna columna coincidió con un campo del apoyo.</p>
          ) : (
            <dl className="divide-y divide-border rounded-lg border border-border bg-surface text-sm">
              {mapped.map(([field, headers]) => (
                <div key={field} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 px-3 py-2">
                  <dt className="font-medium">{labelOf(field)}</dt>
                  <dd className="text-text-secondary">{headers.join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {report.ignored_columns.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Columnas sin usar</h3>
            <p className="text-[13px] text-text-secondary">
              Si alguna trae un dato del apoyo, elige el campo que llena y vuelve a simular.
            </p>
            <ul className="space-y-2">
              {report.ignored_columns.map((header) => (
                <li key={header} className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-3">
                  <span className="truncate text-sm" title={header}>{header}</span>
                  <Dropdown
                    aria-label={`Campo para la columna ${header}`}
                    value={extra[header] ?? NOT_USED}
                    onValueChange={(field) => onMap(header, field)}
                    options={fieldOptions}
                  />
                </li>
              ))}
            </ul>
            {chosen > 0 && (
              <div className="space-y-1.5 pt-1">
                <Button variant="outline" size="sm" onClick={onKeepMapping} disabled={!supplier || keepingMapping} className="max-sm:h-11">
                  {keepingMapping ? "Guardando en el perfil" : "Guardar este mapeo en el perfil"}
                </Button>
                <p className="text-[13px] text-text-secondary" aria-live="polite">
                  {mappingSaved
                    ? `Guardado en el perfil de ${supplier?.label}. Los próximos archivos de este proveedor se leen así.`
                    : supplier
                      ? "Así los próximos archivos de este proveedor se leen sin mapear de nuevo."
                      : "Elige el proveedor arriba para guardar el mapeo en su perfil."}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {report.preview.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">
            Vista previa{report.valid > report.preview.length ? ` (primeras ${report.preview.length} de ${report.valid.toLocaleString("es-CO")} filas válidas)` : ""}
          </h3>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface md:hidden">
            {report.preview.map((row) => (
              <li key={row.row_number} className="space-y-1 px-3 py-2 text-sm">
                <span className="flex justify-between gap-3">
                  <span className="truncate">
                    <span className="text-text-secondary">Fila {row.row_number}</span>
                    {row.product_sku && <span className="font-mono"> · {row.product_sku}</span>}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{formatSupplierValue(row.calc_method, row.supplier_value)}</span>
                </span>
                <span className="block truncate text-xs text-text-secondary">
                  {calcMethodLabel(row.calc_method)} · {kindLabel(row.kind)} ·{" "}
                  {row.customer_nit ? `NIT ${row.customer_nit}` : "Todos los clientes"}
                </span>
                <ActionBadge action={row.action} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full min-w-max text-left text-sm">
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-2 text-right">Fila</th>
                  <th scope="col" className="px-3 py-2">Acción</th>
                  <th scope="col" className="px-3 py-2">Proveedor</th>
                  <th scope="col" className="px-3 py-2">Clase</th>
                  <th scope="col" className="px-3 py-2">Cliente</th>
                  <th scope="col" className="px-3 py-2">SKU</th>
                  <th scope="col" className="px-3 py-2 text-right">Valor del apoyo</th>
                  <th scope="col" className="px-3 py-2 text-right">Vigencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.preview.map((row) => (
                  <tr key={row.row_number}>
                    <td className="px-3 py-2 text-right tabular-nums">{row.row_number}</td>
                    <td className="px-3 py-2">
                      <ActionBadge action={row.action} />
                    </td>
                    <td className="px-3 py-2 font-mono text-[13px]">{row.supplier_code ?? "Sin código"}</td>
                    <td className="px-3 py-2">
                      <span className="block">{kindLabel(row.kind)}</span>
                      {row.program && <span className="block max-w-56 truncate text-xs text-text-secondary">{row.program}</span>}
                    </td>
                    <td className="px-3 py-2 font-mono text-[13px]">{row.customer_nit ?? <span className="font-sans">Todos</span>}</td>
                    <td className="px-3 py-2 font-mono text-[13px]">{row.product_sku ?? <span className="font-sans">Todo el portafolio</span>}</td>
                    <td className="px-3 py-2 text-right">
                      <span className="block tabular-nums">{formatSupplierValue(row.calc_method, row.supplier_value)}</span>
                      <span className="block text-xs text-text-secondary">{calcMethodLabel(row.calc_method)}</span>
                    </td>
                    <td className="px-3 py-2 text-right text-xs tabular-nums whitespace-nowrap">
                      {row.valid_from ? formatDay(row.valid_from) : "Sin inicio"} a {row.valid_to ? formatDay(row.valid_to) : "indefinido"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {report.missing > 0 && <Missing report={report} expireMissing={expireMissing} />}
    </section>
  );
}

/**
 * «Descargar filas con error»: the rows of the load that had an error, as they came, with an
 * «Errores» column (API #181). Fixed, the file goes back through this same load.
 */
function ErrorsDownload({ jobId }: { jobId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setPending(true);
    setError(null);
    try {
      await downloadBulkErrors(jobId);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" size="sm" onClick={() => void run()} disabled={pending} className="max-sm:h-11">
        <DownloadIcon aria-hidden="true" /> {pending ? "Descargando" : "Descargar filas con error"}
      </Button>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </div>
  );
}

const ACTIONS: Record<BulkRowAction, { label: string; tone: BadgeTone }> = {
  crear: { label: "Crea", tone: "success" },
  actualizar: { label: "Actualiza", tone: "info" },
  sin_cambio: { label: "Sin cambio", tone: "neutral" },
};

function ActionBadge({ action }: { action: BulkRowAction }) {
  const shown = ACTIONS[action] ?? { label: action, tone: "neutral" as const };
  return <Badge tone={shown.tone}>{shown.label}</Badge>;
}

/** "3 apoyos nuevos, 5 actualizados y 2 vencidos." Projected in the simulation, done once applied. */
function appliedSummary(report: BulkReport, projected = false): string {
  const created = projected ? report.to_create : report.created.length;
  const updated = projected ? report.to_update : report.updated.length;
  const expired = projected ? report.to_expire : report.expired.length;
  const retired = projected ? (report.to_retire ?? 0) : (report.retired?.length ?? 0);
  const parts = [
    created > 0 && count(created, "apoyo nuevo", "apoyos nuevos"),
    updated > 0 &&
      `${count(updated, projected ? "apoyo se actualiza" : "apoyo actualizado", projected ? "apoyos se actualizan" : "actualizados")} (misma llave, con cambios)`,
    expired > 0 && count(expired, projected ? "ausente se vence" : "ausente vencido", projected ? "ausentes se vencen" : "ausentes vencidos"),
    retired > 0 && count(retired, projected ? "guardado se retira" : "guardado retirado", projected ? "guardados se retiran" : "guardados retirados"),
  ].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return projected ? "No hay cambios para guardar." : "No cambió ningún apoyo.";
  const text = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function Figure({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-3 py-2">
      <dt className="text-[13px] text-text-secondary">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value.toLocaleString("es-CO")}</dd>
      {detail && <dd className="text-xs text-text-secondary">{detail}</dd>}
    </div>
  );
}

/** Stored supports the file no longer brings, and whether this load closes each one. */
function Missing({ report, expireMissing }: { report: BulkReport; expireMissing: boolean }) {
  const rows = report.missing_preview;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">
        Ausentes{report.missing > rows.length ? ` (primeros ${rows.length} de ${report.missing.toLocaleString("es-CO")})` : ""}
      </h3>
      <p className="max-w-prose text-[13px] text-text-secondary">
        Apoyos vigentes o programados del mismo proveedor y clase que este archivo no trae.
        {expireMissing
          ? " Los marcados se cierran el día anterior a la carga; los que aún no empiezan quedan como están."
          : " Quedan como están: activa «Vencer los apoyos que ya no vienen» para cerrarlos."}
      </p>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2">Cliente</th>
              <th scope="col" className="px-3 py-2">SKU</th>
              <th scope="col" className="px-3 py-2 text-right">Vigencia</th>
              <th scope="col" className="px-3 py-2">Con esta carga</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.support_id}>
                <td className="px-3 py-2 font-mono text-[13px]">{row.customer_nit ?? <span className="font-sans">Todos</span>}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{row.product_sku ?? <span className="font-sans">Todo el portafolio</span>}</td>
                <td className="px-3 py-2 text-right text-xs tabular-nums whitespace-nowrap">
                  {row.valid_from ? formatDay(row.valid_from) : "Sin inicio"} a {row.valid_to ? formatDay(row.valid_to) : "indefinido"}
                </td>
                <td className="px-3 py-2">
                  {row.expires ? <Badge tone="warning">Se vence</Badge> : <span className="text-text-secondary">Sigue igual</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
