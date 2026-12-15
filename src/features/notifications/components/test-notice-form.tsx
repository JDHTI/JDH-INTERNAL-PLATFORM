"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { CloudOff, Paperclip, Send, X } from "lucide-react";
import { toast } from "sonner";

import { useAreas } from "@/features/areas/hooks/use-areas";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { errorMessage } from "@/shared/lib/api-client";
import { formatBytes } from "@/shared/lib/format";

import { sendTestNotice } from "../services/notifications.service";

/*
 * TEMPORARY (API #198): TI's test notices, under TI › Administración. Remove
 * this file with the `notificaciones` entry of ADMIN_SECTIONS, its branch in
 * admin-manager.tsx, its page and `sendTestNotice`.
 */

const TITLE_MAX = 200;
const MESSAGE_MAX = 500;
/** What the API takes; it checks again, content and antivirus included. */
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx,.doc";
const ACCEPTED = new Set(ACCEPT.split(","));
const MAX_BYTES = 10 * 1024 * 1024;

function fileProblem(file: File): string | null {
  const extension = file.name.includes(".") ? `.${file.name.split(".").pop()!.toLowerCase()}` : "";
  if (!ACCEPTED.has(extension)) return "Ese tipo de archivo no se admite. Usa PDF, imagen, Excel o Word.";
  if (file.size > MAX_BYTES) return "El archivo pesa más de 10 MB.";
  return null;
}

type Errors = Partial<Record<"area" | "titulo" | "mensaje" | "adjunto", string>>;

/**
 * A test notice to every active person of one area, and to the sender if they
 * ask for it. It arrives like any other: live in the workspace bell, with the
 * attachment to download.
 */
export default function TestNoticeForm() {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const areas = useAreas();
  const [area, setArea] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [includeMe, setIncludeMe] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  const send = useMutation({
    mutationFn: sendTestNotice,
    onSuccess: (result) => {
      const areaName = areas.data?.find((item) => item.slug === result.area)?.name ?? result.area;
      toast.success(
        result.destinatarios === 1
          ? `Enviada a 1 persona de ${areaName}.`
          : `Enviada a ${result.destinatarios} personas de ${areaName}.`
      );
      // The area stays: the next test usually goes to the same one.
      setTitle("");
      setMessage("");
      setFile(null);
    },
  });

  const choose = (chosen: File | undefined) => {
    if (!chosen) return;
    const problem = fileProblem(chosen);
    setErrors((current) => ({ ...current, adjunto: problem ?? undefined }));
    setFile(problem ? null : chosen);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!area) next.area = "Elige el área.";
    if (!title.trim()) next.titulo = "Escribe el título.";
    if (!message.trim()) next.mensaje = "Escribe el mensaje.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    send.mutate({ area, titulo: title.trim(), mensaje: message.trim(), incluirme: includeMe, adjunto: file });
  };

  if (areas.isPending) {
    return <div className="h-80 max-w-2xl animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las áreas" />;
  }

  if (areas.error) {
    return (
      <StatePanel
        icon={CloudOff}
        title="No se pudieron cargar las áreas"
        tone="danger"
        action={
          <Button variant="outline" onClick={() => areas.refetch()}>
            Reintentar
          </Button>
        }
      >
        {errorMessage(areas.error)}
      </StatePanel>
    );
  }

  const ids = { area: `${id}-area`, title: `${id}-titulo`, message: `${id}-mensaje`, includeMe: `${id}-incluirme`, file: `${id}-adjunto` };

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-5 rounded-lg border border-border bg-surface p-4 md:p-5">
      <Field label="Área" htmlFor={ids.area} error={errors.area} hint="Llega a todas sus personas activas.">
        <Dropdown
          id={ids.area}
          options={(areas.data ?? []).map((item) => ({ value: item.slug, label: item.name }))}
          value={area}
          onValueChange={(value) => {
            setArea(value);
            setErrors((current) => ({ ...current, area: undefined }));
          }}
          placeholder="Elige un área"
          searchable
          aria-invalid={Boolean(errors.area)}
          disabled={send.isPending}
        />
      </Field>

      <Field label="Título" htmlFor={ids.title} error={errors.titulo} hint={`${title.length} de ${TITLE_MAX} caracteres`}>
        <Input
          id={ids.title}
          value={title}
          maxLength={TITLE_MAX}
          onChange={(event) => {
            setTitle(event.target.value);
            setErrors((current) => ({ ...current, titulo: undefined }));
          }}
          aria-invalid={Boolean(errors.titulo)}
          aria-describedby={errors.titulo ? `${ids.title}-error` : `${ids.title}-hint`}
          disabled={send.isPending}
        />
      </Field>

      <Field label="Mensaje" htmlFor={ids.message} error={errors.mensaje} hint={`${message.length} de ${MESSAGE_MAX} caracteres`}>
        <Textarea
          id={ids.message}
          value={message}
          maxLength={MESSAGE_MAX}
          rows={4}
          onChange={(event) => {
            setMessage(event.target.value);
            setErrors((current) => ({ ...current, mensaje: undefined }));
          }}
          aria-invalid={Boolean(errors.mensaje)}
          aria-describedby={errors.mensaje ? `${ids.message}-error` : `${ids.message}-hint`}
          disabled={send.isPending}
        />
      </Field>

      <div className="space-y-1.5">
        <span id={ids.file} className="block text-[13px] font-medium">
          Adjunto <span className="font-normal text-text-secondary">(opcional)</span>
        </span>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            disabled={send.isPending}
            aria-describedby={`${ids.file} ${ids.file}-note`}
          >
            <Paperclip aria-hidden="true" />
            {file ? "Elegir otro archivo" : "Elegir archivo"}
          </Button>
          {file && (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-sm">
              <span className="truncate">{file.name}</span>
              <span className="shrink-0 text-text-secondary">{formatBytes(file.size)}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setFile(null)}
                aria-label={`Quitar ${file.name}`}
                disabled={send.isPending}
              >
                <X aria-hidden="true" />
              </Button>
            </span>
          )}
        </div>
        {errors.adjunto ? (
          <p id={`${ids.file}-note`} className="text-[13px] text-danger">
            {errors.adjunto}
          </p>
        ) : (
          <p id={`${ids.file}-note`} className="text-[13px] text-text-secondary">
            PDF, imagen, Excel o Word, de hasta 10 MB. Pasa por antivirus antes de enviarse.
          </p>
        )}
      </div>

      <label htmlFor={ids.includeMe} className="flex items-start gap-2 text-sm">
        <input
          id={ids.includeMe}
          type="checkbox"
          checked={includeMe}
          onChange={(event) => setIncludeMe(event.target.checked)}
          disabled={send.isPending}
          className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <span>
          <span className="block font-medium">Enviarme también a mí</span>
          <span className="text-text-secondary">Para ver en tu campana cómo llega, aunque no seas del área.</span>
        </span>
      </label>

      {send.error && (
        <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger">
          {errorMessage(send.error)}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={send.isPending}>
          <Send aria-hidden="true" />
          {send.isPending ? "Enviando…" : "Enviar aviso de prueba"}
        </Button>
      </div>
    </form>
  );
}
