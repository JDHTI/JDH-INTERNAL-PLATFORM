"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Ban, Camera, CheckCircle2, Download, ExternalLink, FileUp, Loader2, Paperclip, Trash2 } from "lucide-react";
import { toast } from "sonner";

import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { Alert } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { formatIso } from "@/shared/lib/iso-date";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { useAttachFile, useDetachFile, useFormat, useFormats, useInspection, useVoidInspection } from "../hooks/use-sig-formats";
import {
  formatDateTime,
  formatKg,
  formatPath,
  formatScore,
  formatsPath,
  hasScale,
  inspectionPath,
  totalWeight,
  versionLine,
} from "../lib/format";
import { downloadInspectionWorkbook, getInspectionFileLink } from "../services/sig-formats.service";
import type { Inspection, InspectionFile } from "../types/sig-formats.types";
import { FormatError, FormatSkeleton } from "./format-states";
import InspectionAnswers from "./inspection-answers";

/**
 * One inspection as it was registered: who, when and with which version, its compliance, its
 * answers drawn with that version's definition, the Excel on the original sheet, its
 * attachments (a photo from the phone's camera, a signed sheet) and, for the area's management, «Anular».
 */
export default function InspectionDetail({ area, id, justRegistered }: { area: string; id: string; justRegistered: boolean }) {
  const inspection = useInspection(id);
  const data = inspection.data;
  // What the person may do comes with the format; a retired one answers 404 and leaves it read only.
  const format = useFormat(data?.format.slug ?? null);
  const menu = useFormats(area);
  useBreadcrumbLabel(`${formatsPath(area)}/inspecciones`, "Inspecciones");
  useBreadcrumbLabel(inspectionPath(area, id), data?.consecutive);

  if (inspection.isPending || menu.isPending || format.isLoading) return <FormatSkeleton />;
  // An active format the area's menu does not list belongs to another one: opened from here, it is a 404.
  const isForeign =
    menu.data !== undefined && format.data !== undefined && !menu.data.some((item) => item.slug === format.data.slug);
  if (inspection.isError || isForeign) {
    return (
      <FormatError
        error={inspection.error ?? new ApiError(404, "Esta inspección no es de esta área.")}
        onRetry={() => inspection.refetch()}
        area={area}
        missingTitle="Esta inspección no existe o es de otra área"
      />
    );
  }

  return (
    <DetailBody
      area={area}
      inspection={inspection.data}
      canManage={format.data?.can_manage === true}
      isVoid={inspection.data.voided_at !== null}
      justRegistered={justRegistered}
    />
  );
}

function DetailBody({
  area,
  inspection,
  canManage,
  isVoid,
  justRegistered,
}: {
  area: string;
  inspection: Inspection;
  canManage: boolean;
  isVoid: boolean;
  justRegistered: boolean;
}) {
  const [downloading, setDownloading] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const score = formatScore(inspection.score);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadInspectionWorkbook(inspection.id, inspection.consecutive);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {justRegistered && !isVoid && (
        <Alert severity="success">
          Quedó registrada con el consecutivo <span className="font-mono font-medium">{inspection.consecutive}</span>. Si tienes fotos o la hoja
          firmada, adjúntalas abajo.
        </Alert>
      )}

      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="font-mono text-2xl font-semibold tracking-tight max-md:text-xl">{inspection.consecutive}</h1>
          <p className="text-sm">
            <Link href={formatPath(area, inspection.format.slug)} className="rounded-sm font-medium underline underline-offset-2">
              {inspection.format.name}
            </Link>
          </p>
          <p className="tabular text-sm text-text-secondary">
            {versionLine(inspection.format.code, inspection.format.version, inspection.format.issued_on)}
          </p>
          {(isVoid || inspection.source === "importacion") && (
            <p className="flex flex-wrap gap-1.5 pt-1">
              {isVoid && <Badge tone="danger">Anulada</Badge>}
              {inspection.source === "importacion" && <Badge tone="neutral">Histórico</Badge>}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row md:justify-end">
          <Button variant="outline" size="lg" className="max-md:h-11" onClick={download} disabled={downloading}>
            {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            Descargar Excel
          </Button>
          {canManage && !isVoid && (
            <Button variant="danger" size="lg" className="max-md:h-11" onClick={() => setVoiding(true)}>
              <Ban aria-hidden="true" />
              Anular
            </Button>
          )}
        </div>
      </div>

      {isVoid && (
        <Alert severity="danger">
          Anulada el {formatDateTime(inspection.voided_at!)}
          {inspection.voided_by ? ` por ${inspection.voided_by}` : ""}. Motivo: {inspection.void_reason}. No cuenta en las cifras.
        </Alert>
      )}

      {/* Phone: the summary and the attachments come first, then the answers. From xl they are a
          column fixed beside the answers, so a long checklist scrolls with its facts in view. */}
      <div className="space-y-6 xl:grid xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start xl:gap-6 xl:space-y-0 2xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6 xl:sticky xl:top-0 xl:col-start-2 xl:row-start-1 xl:max-h-[calc(100dvh-7.5rem)] xl:overflow-y-auto xl:overscroll-contain xl:[scrollbar-width:thin]">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-border bg-surface p-4 text-sm md:grid-cols-4 xl:grid-cols-2">
        <div>
          <dt className="text-[13px] text-text-secondary">Fecha</dt>
          <dd className="tabular">{formatIso(inspection.inspected_on)}</dd>
        </div>
        {hasScale(inspection.definition) ? (
          <>
            <div>
              <dt className="text-[13px] text-text-secondary">Cumplimiento</dt>
              <dd className="tabular text-xl font-semibold">{score ?? "No aplica"}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-text-secondary">Hallazgos</dt>
              <dd className="tabular text-xl font-semibold">{inspection.bad_count}</dd>
            </div>
          </>
        ) : (
          <div>
            <dt className="text-[13px] text-text-secondary">Total pesado</dt>
            <dd className="tabular text-xl font-semibold">
              {formatKg(totalWeight(inspection.definition, inspection.sections))}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-[13px] text-text-secondary">Sede</dt>
          <dd>{inspection.site ?? <span className="text-text-secondary">Sin dato</span>}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[13px] text-text-secondary">Inspeccionó</dt>
          <dd>{inspection.inspector_name}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[13px] text-text-secondary">
            {inspection.source === "importacion" ? "Cargó del histórico" : "Registró"}
          </dt>
          <dd>
            {inspection.registered_by_name ?? inspection.registered_by_email}
            <span className="text-text-secondary"> · {formatDateTime(inspection.registered_at)}</span>
          </dd>
        </div>
      </dl>

      <Attachments inspection={inspection} canManage={canManage} />
      </div>

      <div className="@container/answers min-w-0 space-y-6 xl:col-start-1 xl:row-start-1">
        <InspectionAnswers definition={inspection.definition} header={inspection.header} sections={inspection.sections} />

        {inspection.observations && (
          <section aria-labelledby="observaciones" className="space-y-2">
            <h2 id="observaciones" className="text-base font-semibold">
              Observaciones
            </h2>
            <p className="text-sm whitespace-pre-line">{inspection.observations}</p>
          </section>
        )}
      </div>
      </div>

      {voiding && <VoidDialog inspection={inspection} onClose={() => setVoiding(false)} />}
    </div>
  );
}

/**
 * The inspection's files. «Tomar foto» opens the phone's camera straight away; «Subir archivo»
 * takes a photo from the gallery or a signed sheet. Management removes a support; the historical
 * workbook stays.
 */
function Attachments({ inspection, canManage }: { inspection: Inspection; canManage: boolean }) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const attach = useAttachFile(inspection.id);
  const detach = useDetachFile(inspection.id);
  const [removing, setRemoving] = useState<InspectionFile | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const upload = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    attach.mutate(file, {
      onSuccess: () => toast.success(`«${file.name}» quedó adjunto.`),
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  const open = async (file: InspectionFile) => {
    // Opened before the request, so the browser takes it as the click's own tab.
    const tab = window.open("", "_blank");
    setOpening(file.document_id);
    try {
      const link = await getInspectionFileLink(inspection.id, file.document_id, true);
      if (tab) tab.location.href = link.url;
      else window.location.assign(link.url);
    } catch (error) {
      tab?.close();
      toast.error(errorMessage(error));
    } finally {
      setOpening(null);
    }
  };

  return (
    <section aria-labelledby="adjuntos" className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="adjuntos" className="text-base font-semibold">
          Adjuntos
        </h2>
        {inspection.can_attach && (
          <div className="flex gap-2 max-sm:[&>*]:flex-1">
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                upload(event.target.files);
                event.target.value = "";
              }}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf,.xlsx,.xls"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                upload(event.target.files);
                event.target.value = "";
              }}
            />
            <Button variant="secondary" className="max-md:h-11 md:hidden" onClick={() => cameraRef.current?.click()} disabled={attach.isPending}>
              <Camera aria-hidden="true" />
              Tomar foto
            </Button>
            <Button variant="secondary" className="max-md:h-11" onClick={() => fileRef.current?.click()} disabled={attach.isPending}>
              {attach.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileUp aria-hidden="true" />}
              Subir archivo
            </Button>
          </div>
        )}
      </div>

      {inspection.file_list.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg border border-dashed border-border-control px-3 py-3 text-sm text-text-secondary">
          <Paperclip className="size-4 shrink-0" aria-hidden="true" />
          {inspection.can_attach ? "Sin adjuntos. Una foto del hallazgo o la hoja firmada sirven de soporte." : "Sin adjuntos."}
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {inspection.file_list.map((file) => (
            <li key={file.document_id} className="flex items-center gap-2 bg-surface px-3 py-1.5">
              <div className="min-w-0 flex-1 py-1">
                <p className="truncate text-sm font-medium" title={file.name}>
                  {file.name}
                </p>
                <p className="truncate text-[13px] text-text-secondary">
                  {file.kind === "original" ? "Excel histórico" : "Soporte"} · {file.uploaded_by} · {formatDateTime(file.created_at)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="max-md:size-11"
                aria-label={`Abrir ${file.name}`}
                title="Abrir"
                onClick={() => open(file)}
                disabled={opening === file.document_id}
              >
                {opening === file.document_id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ExternalLink aria-hidden="true" />}
              </Button>
              {canManage && file.kind === "soporte" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="max-md:size-11"
                  aria-label={`Quitar ${file.name}`}
                  title="Quitar"
                  onClick={() => {
                    detach.reset();
                    setRemoving(file);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {removing && (
        <ConfirmDeleteDialog
          open
          onOpenChange={(next) => !next && setRemoving(null)}
          title="Quitar el adjunto"
          confirmLabel="Quitar adjunto"
          isPending={detach.isPending}
          error={detach.error ? errorMessage(detach.error) : null}
          onConfirm={() =>
            detach.mutate(removing.document_id, {
              onSuccess: () => {
                toast.success(`«${removing.name}» ya no está adjunto.`);
                setRemoving(null);
              },
            })
          }
        >
          «{removing.name}» deja de ser soporte de {inspection.consecutive}.
        </ConfirmDeleteDialog>
      )}
    </section>
  );
}

function VoidDialog({ inspection, onClose }: { inspection: Inspection; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const mutation = useVoidInspection(inspection.id);
  const tooShort = reason.trim().length < 3;
  const fieldError = touched && tooShort ? "Escribe el motivo, con al menos 3 caracteres." : null;

  return (
    <Dialog
      open
      onOpenChange={(next) => !next && !mutation.isPending && onClose()}
      title={`Anular ${inspection.consecutive}`}
      description="Queda a la vista con el motivo, pero deja de contar en las cifras. No se puede deshacer: si hace falta, se registra de nuevo."
      isForm
      narrow
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);
          if (tooShort) return;
          mutation.mutate(reason.trim(), {
            onSuccess: () => {
              toast.success(`${inspection.consecutive} quedó anulada.`);
              onClose();
            },
          });
        }}
      >
        <Field label="Motivo" htmlFor="void-reason" error={fieldError}>
          <Textarea
            id="void-reason"
            value={reason}
            maxLength={500}
            rows={3}
            onChange={(event) => setReason(event.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? "void-reason-error" : undefined}
          />
        </Field>
        <DialogError message={mutation.error ? errorMessage(mutation.error) : null} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button type="submit" variant="danger" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
            Anular inspección
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
