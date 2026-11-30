"use client";

import { useDeferredValue, useId, useState } from "react";
import { FileText, Loader2, Search } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useRouteDocuments } from "../hooks/use-training";
import type { TrainingScope } from "../lib/scope";
import type { StepAdmin, StepInput, StepKind } from "../types/training.types";

type PickedDocument = { id: string; name: string; extension: string };

/** Where the document search looks: the route's owner area repository. */
interface DocumentSource {
  scope: TrainingScope;
  routeId: string;
  ownerArea: string;
}

/**
 * A step: a document of the area's repository (only a pointer, the file is
 * never copied) or a link. The quiz is edited apart, from the step's row.
 */
export default function StepDialog({
  open,
  onOpenChange,
  source,
  step,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: DocumentSource;
  step: StepAdmin | null;
  onSubmit: (input: StepInput) => Promise<unknown>;
  isPending: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
      title={step ? "Editar paso" : "Nuevo paso"}
      description="Lo que la persona debe leer en este paso. Primero se sube el archivo al gestor documental del área dueña; aquí solo se enlaza."
      isForm
      wide
    >
      {open && (
        <StepForm
          key={step?.id ?? "new"}
          source={source}
          step={step}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          isPending={isPending}
        />
      )}
    </Dialog>
  );
}

function StepForm({
  source,
  step,
  onSubmit,
  onCancel,
  isPending,
}: {
  source: DocumentSource;
  step: StepAdmin | null;
  onSubmit: (input: StepInput) => Promise<unknown>;
  onCancel: () => void;
  isPending: boolean;
}) {
  const id = useId();
  const [kind, setKind] = useState<StepKind>(step?.kind ?? "documento");
  const [title, setTitle] = useState(step?.title ?? "");
  const [description, setDescription] = useState(step?.description ?? "");
  const [document, setDocument] = useState<PickedDocument | null>(step?.document ?? null);
  const [url, setUrl] = useState(step?.url ?? "");
  const [errors, setErrors] = useState<{ title?: string; document?: string; url?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const found: typeof errors = {};
    if (!title.trim()) found.title = "Escribe el título del paso.";
    if (kind === "documento" && !document) found.document = "Elige un documento del repositorio.";
    if (kind === "enlace" && !/^https?:\/\/\S+$/.test(url.trim())) found.url = "Escribe un enlace que empiece por https://.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      await onSubmit({
        kind,
        title: title.trim(),
        description: description.trim() || null,
        document_id: kind === "documento" ? (document?.id ?? null) : null,
        url: kind === "enlace" ? url.trim() : null,
      });
    } catch (failure) {
      setFormError(errorMessage(failure as Error));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={isPending} className="min-w-0 space-y-4">
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-[13px] font-medium">Tipo</legend>
          <div className="flex flex-wrap gap-2">
            <ToggleChip active={kind === "documento"} onClick={() => setKind("documento")}>
              Documento del repositorio
            </ToggleChip>
            <ToggleChip active={kind === "enlace"} onClick={() => setKind("enlace")}>
              Enlace
            </ToggleChip>
          </div>
        </fieldset>

        {kind === "documento" ? (
          <DocumentPicker source={source} value={document} onChange={setDocument} error={errors.document} />
        ) : (
          <Field label="Enlace" htmlFor={`${id}-url`} error={errors.url} hint="Por ejemplo, un video o una página interna.">
            <Input
              id={`${id}-url`}
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://"
              aria-invalid={errors.url ? true : undefined}
              aria-describedby={errors.url ? `${id}-url-error` : `${id}-url-hint`}
              className="max-md:h-11"
            />
          </Field>
        )}

        <Field label="Título" htmlFor={`${id}-title`} error={errors.title}>
          <Input
            id={`${id}-title`}
            value={title}
            maxLength={150}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${id}-title-error` : undefined}
            className="max-md:h-11"
          />
        </Field>
        <Field label="Qué debe sacar de este paso" htmlFor={`${id}-description`} optional>
          <Textarea id={`${id}-description`} rows={2} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </fieldset>

      <DialogError message={formError} />
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending} className="max-md:h-11">
          {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {step ? "Guardar" : "Agregar paso"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Searches the owner area's repository; the first page of matches is enough to pick one. */
function DocumentPicker({
  source,
  value,
  onChange,
  error,
}: {
  source: DocumentSource;
  value: PickedDocument | null;
  onChange: (document: PickedDocument) => void;
  error?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query.trim());
  const results = useRouteDocuments(source.scope, source.routeId, source.ownerArea, deferred);

  return (
    <div className="space-y-2">
      <Field label="Documento" htmlFor={`${id}-search`} error={error}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
          <Input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Busca por nombre en el gestor documental del área dueña"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-search-error` : undefined}
            className="pl-8 max-md:h-11"
          />
        </div>
      </Field>

      {value && (
        <p className="flex items-center gap-2 text-[13px]">
          <FileText className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Elegido: <span className="font-medium">{value.name}</span> ({value.extension.toUpperCase()})
          </span>
        </p>
      )}

      <div className="max-h-56 overflow-y-auto rounded-md border border-border" aria-live="polite">
        {results.isPending && <p className="px-3 py-2 text-[13px] text-text-secondary">Buscando…</p>}
        {results.isError && <p className="px-3 py-2 text-[13px] text-danger">{errorMessage(results.error)}</p>}
        {results.data && results.data.items.length === 0 && (
          <p className="px-3 py-2 text-[13px] text-text-secondary">
            {deferred ? "Ningún documento coincide." : "El repositorio del área está vacío."}
          </p>
        )}
        {results.data && results.data.items.length > 0 && (
          <ul className="divide-y divide-border">
            {results.data.items.map((item) => {
              const selected = value?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onChange({ id: item.id, name: item.name, extension: item.extension })}
                    aria-pressed={selected}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors max-md:min-h-11",
                      "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      selected ? "bg-canvas-subtle font-medium" : "hover:bg-canvas-subtle"
                    )}
                  >
                    <FileText className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                    <span className="font-mono text-xs text-text-secondary uppercase">{item.extension}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
