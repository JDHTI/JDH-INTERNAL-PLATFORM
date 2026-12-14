"use client";

import { useId, useState } from "react";
import { Download, ExternalLink, Loader2, Paperclip, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { errorMessage } from "@/shared/lib/api-client";
import { formatBytes } from "@/shared/lib/format";
import FileTypeIcon from "@/features/documents/components/file-type-icon";

import { useRemoveRequestAttachment, useRequestAttachments } from "../hooks/use-internal-requests";
import { viewRequestAttachment } from "../services/internal-requests.service";
import { MAX_REQUEST_ATTACHMENTS, type InternalSupportRequest } from "../types/internal-request.types";
import { dateTime } from "./jdh-support";

export interface AttachmentDraft {
  files: File[];
  description: string;
}

export const EMPTY_ATTACHMENTS: AttachmentDraft = { files: [], description: "" };

/**
 * Optional files backing an approval or a rejection. They go up after the decision, and stay on
 * the request only: the supports the approval creates do not carry them.
 */
export function AttachmentPicker({
  value,
  onChange,
  disabled,
}: {
  value: AttachmentDraft;
  onChange: (next: AttachmentDraft) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const tooMany = value.files.length > MAX_REQUEST_ATTACHMENTS;
  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <legend className="text-[13px] font-medium">
        Soporte <span className="font-normal text-text-secondary">(opcional)</span>
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={`${id}-files`}
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border-control bg-surface px-3 text-sm font-medium hover:bg-canvas-subtle has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring max-md:h-11"
        >
          <Paperclip className="size-4" aria-hidden="true" /> Adjuntar archivos
          <input
            id={`${id}-files`}
            type="file"
            multiple
            className="sr-only"
            onChange={(event) => {
              const picked = Array.from(event.target.files ?? []);
              // The same file twice is kept once.
              const known = new Set(value.files.map((file) => `${file.name}:${file.size}`));
              onChange({ ...value, files: [...value.files, ...picked.filter((file) => !known.has(`${file.name}:${file.size}`))] });
              event.target.value = "";
            }}
          />
        </label>
        <span className="text-[13px] text-text-secondary">Hasta {MAX_REQUEST_ATTACHMENTS} archivos. Se suben al guardar la decisión.</span>
      </div>
      {value.files.length > 0 && (
        <>
          <ul className="divide-y divide-border rounded-md border border-border" aria-label="Archivos para adjuntar">
            {value.files.map((file, index) => (
              <li key={`${file.name}:${file.size}`} className="flex min-h-10 items-center gap-2 px-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
                <span className="shrink-0 tabular-nums text-xs text-text-secondary">{formatBytes(file.size)}</span>
                <button
                  type="button"
                  onClick={() => onChange({ ...value, files: value.files.filter((_, at) => at !== index) })}
                  aria-label={`Quitar ${file.name}`}
                  className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-11"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {tooMany && (
            <p role="alert" className="text-[13px] text-danger">
              Son {value.files.length}; se adjuntan máximo {MAX_REQUEST_ATTACHMENTS}. Quita algunos.
            </p>
          )}
          <div className="space-y-1.5">
            <label htmlFor={`${id}-description`} className="block text-[13px] font-medium">
              Descripción del soporte <span className="font-normal text-text-secondary">(opcional)</span>
            </label>
            <Textarea
              id={`${id}-description`}
              rows={2}
              maxLength={1000}
              value={value.description}
              onChange={(event) => onChange({ ...value, description: event.target.value })}
            />
          </div>
        </>
      )}
    </fieldset>
  );
}

/**
 * «Ver soporte (N)», only when the request has documents: the list loads when it opens. Who decides
 * requests may remove one.
 */
export function RequestSupport({ request, canRemove }: { request: InternalSupportRequest; canRemove: boolean }) {
  const count = request.attachments_count ?? 0;
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (count === 0) return null;
  return (
    <div className="space-y-2">
      <Button variant="ghost" size="sm" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={listId} className="-ml-2 max-md:h-11">
        <Paperclip aria-hidden="true" /> {open ? "Ocultar soporte" : `Ver soporte (${count})`}
      </Button>
      {open && (
        <div id={listId}>
          <SupportList requestId={request.id} canRemove={canRemove} />
        </div>
      )}
    </div>
  );
}

function SupportList({ requestId, canRemove }: { requestId: string; canRemove: boolean }) {
  const list = useRequestAttachments(requestId, true);
  const remove = useRemoveRequestAttachment(requestId);
  const [busy, setBusy] = useState<string | null>(null);

  // Signed links last minutes: asked for on click and used at once. The tab opens first so the
  // browser does not take it for a popup.
  const open = async (documentId: string, download: boolean) => {
    setBusy(documentId);
    const tab = download ? null : window.open("", "_blank");
    try {
      const link = await viewRequestAttachment(requestId, documentId, download);
      if (tab) tab.location.href = link.url;
      else window.location.assign(link.url);
    } catch (failure) {
      tab?.close();
      toast.error(errorMessage(failure));
    } finally {
      setBusy(null);
    }
  };

  if (list.isPending) return <p aria-busy="true" className="text-sm text-text-secondary">Cargando el soporte…</p>;
  if (list.isError) return <p role="alert" className="text-sm text-danger">{errorMessage(list.error)}</p>;
  if (list.data.length === 0) return <p className="text-sm text-text-secondary">La solicitud ya no tiene soporte.</p>;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Soporte de la solicitud">
      {list.data.map((item) => (
        <li key={item.document_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
          <FileTypeIcon extension={item.extension} className="h-6 w-5 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium" title={item.original_filename}>{item.name}</span>
            <span className="block text-xs text-text-secondary">
              <span className="uppercase">{item.extension}</span> · <span className="tabular-nums">{formatBytes(item.size_bytes)}</span> ·{" "}
              {item.linked_by} · {dateTime(item.linked_at)}
            </span>
          </span>
          <span className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon-sm" onClick={() => void open(item.document_id, false)} disabled={busy !== null} aria-label={`Abrir ${item.name}`} className="max-md:size-11">
              {busy === item.document_id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ExternalLink aria-hidden="true" />}
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => void open(item.document_id, true)} disabled={busy !== null} aria-label={`Descargar ${item.name}`} className="max-md:size-11">
              <Download aria-hidden="true" />
            </Button>
            {canRemove && (
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(item.document_id, {
                    onSuccess: () => toast.success(`Se quitó ${item.name} del soporte.`),
                    onError: (failure) => toast.error(errorMessage(failure)),
                  })
                }
                aria-label={`Quitar ${item.name} del soporte`}
                className="max-md:size-11"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
