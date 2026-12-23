"use client";

import { useState } from "react";
import Link from "next/link";
import { CloudUpload, FileCheck2, FileSpreadsheet, FileText, Inbox, Loader2 } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { ApiError, errorMessage } from "@/shared/lib/api-client";

import { useMarkAllUploaded, useMarkUploaded, useQuotationPermissions, useQuotations } from "../hooks/use-quotations";
import { ACTIVATION_PASSED_TEXT, activationPassed } from "../lib/activation";
import { formatCount, formatDateTime } from "../lib/format";
import { downloadQuotationExcel, downloadQuotationFlatFile, downloadToLoadFile } from "../services/quotations.service";
import { type QuotationSummary, isListKind } from "../types/quotations.types";
import { QuotationLoadError } from "./quotations-gate";

/** The most the API lists per page: each section shows up to this many. */
const SECTION_SIZE = 100;

const listOf = (item: QuotationSummary) => item.export_price_list_id ?? item.price_list_id ?? "—";
const nameOf = (item: QuotationSummary) => (isListKind(item.kind) ? (item.price_list_name ?? `Lista ${listOf(item)}`) : item.customer_name);
/** What a file carried: an update that changed since then is not the one that was downloaded. */
const stampOf = (item: QuotationSummary) => `${item.id}:${item.version}`;

interface Selection {
  has: (id: string) => boolean;
  toggle: (id: string) => void;
}

/**
 * Everything validated and not in SIESA yet (`pendiente_carga`), each with its two SIESA files
 * and «Marcar cargada»: the list updates, and the customer quotations that asked for a list. A
 * validated quotation also stays under «Cotizaciones por validar» › «Por cargar»; here it waits
 * with the rest of what has to be loaded (decided 2026-11-20). Whoever validates loads them; the
 * rest see what waits. With two or more waiting, whoever validates can also take the ticked ones
 * of both sections in one file and mark them together (API #251).
 */
export default function ListUpdatesToLoad({ basePath }: { basePath: string }) {
  const canValidate = useQuotationPermissions("lista").data?.can_validate === true;
  const updates = useQuotations({ kind: "lista", mine: false, status: "pendiente_carga", q: "", page: 1, size: SECTION_SIZE });
  const quotations = useQuotations({ kind: "cotizacion", mine: false, status: "pendiente_carga", q: "", page: 1, size: SECTION_SIZE });
  // What was unticked, not what is ticked: everything goes in the file unless someone says otherwise.
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  /** What the general files downloaded on this visit carried. */
  const [downloaded, setDownloaded] = useState<Set<string>>(new Set());
  // The lists as they were when the dialog opened: a refetch behind it cannot add one to the load.
  // It lives here because the bar goes away when fewer than two are left, and the dialog must not.
  const [confirming, setConfirming] = useState<QuotationSummary[] | null>(null);

  const items = [...(updates.data?.items ?? []), ...(quotations.data?.items ?? [])];
  const selected = items.filter((item) => !excluded.has(item.id));
  const together = canValidate && items.length > 1;
  const selection: Selection | undefined = together
    ? {
        has: (id) => !excluded.has(id),
        toggle: (id) =>
          setExcluded((current) => {
            const next = new Set(current);
            if (!next.delete(id)) next.add(id);
            return next;
          }),
      }
    : undefined;

  return (
    <div className="space-y-8">
      {together && (
        <TogetherBar
          selected={selected}
          total={items.length}
          onToggleAll={() => setExcluded(selected.length === items.length ? new Set(items.map((item) => item.id)) : new Set())}
          onStale={() => {
            void updates.refetch();
            void quotations.refetch();
          }}
          onDownloaded={() => setDownloaded(new Set([...downloaded, ...selected.map(stampOf)]))}
          onMark={() => setConfirming(selected)}
        />
      )}
      {confirming && <MarkTogetherDialog items={confirming} downloaded={downloaded} onClose={() => setConfirming(null)} />}
      <ToLoadSection
        id="to-load-updates"
        title="Actualizaciones validadas"
        query={updates}
        basePath={basePath}
        canValidate={canValidate}
        selection={selection}
        subject="las actualizaciones por cargar"
        empty={{
          title: "No hay actualizaciones por cargar",
          text: "Cuando quien valida acepte una actualización, aparece aquí con su Excel y su plano para cargarla en SIESA.",
        }}
      />
      <ToLoadSection
        id="to-load-quotations"
        title="Cotizaciones validadas"
        query={quotations}
        basePath={`${basePath}/cotizaciones`}
        canValidate={canValidate}
        selection={selection}
        subject="las cotizaciones por cargar"
        empty={{
          title: "No hay cotizaciones por cargar",
          text: "Cuando se valide una cotización que pide actualizar o crear una lista, aparece aquí con sus archivos para cargarla en SIESA.",
        }}
      />
    </div>
  );
}

/** One file with the ticked updates of both sections, and marking exactly those loaded. */
function TogetherBar({
  selected,
  total,
  onToggleAll,
  onStale,
  onDownloaded,
  onMark,
}: {
  selected: QuotationSummary[];
  total: number;
  onToggleAll: () => void;
  /** The API said something no longer waits: read both sections again. */
  onStale: () => void;
  /** A general file came down with the lists selected when it was asked for. */
  onDownloaded: () => void;
  onMark: () => void;
}) {
  const [downloading, setDownloading] = useState<"xlsx" | "txt" | null>(null);
  const count = selected.length;
  const created = selected.filter((item) => item.list_action === "creacion");

  const download = async (format: "xlsx" | "txt") => {
    setDownloading(format);
    try {
      await downloadToLoadFile(selected.map((item) => item.id), format);
      onDownloaded();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) onStale();
      toast.error(errorMessage(failure), { duration: Infinity });
    } finally {
      setDownloading(null);
    }
  };

  return (
    <section aria-label="Cargar varias listas juntas" className="space-y-2 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-3 text-sm max-md:min-h-11">
          <input
            type="checkbox"
            checked={count === total}
            ref={(element) => {
              if (element) element.indeterminate = count > 0 && count < total;
            }}
            onChange={onToggleAll}
            aria-label="Seleccionar todas las listas por cargar"
            className="size-4 shrink-0 accent-[var(--primary)] max-md:size-5"
          />
          <span aria-live="polite">
            <span className="font-semibold tabular-nums">{formatCount(count)}</span> de {formatCount(total)} listas seleccionadas
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void download("xlsx")} disabled={count === 0 || downloading !== null} className="max-md:h-11">
            {downloading === "xlsx" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />} Excel general
          </Button>
          <Button variant="outline" onClick={() => void download("txt")} disabled={count === 0 || downloading !== null} className="max-md:h-11">
            {downloading === "txt" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />} Plano general
          </Button>
          <Button onClick={onMark}disabled={count === 0 || downloading !== null} className="max-md:h-11">
            <FileCheck2 aria-hidden="true" /> Marcar cargadas ({formatCount(count)})
          </Button>
        </div>
      </div>
      {created.length > 0 && (
        <p className="text-[13px] text-warning">
          {created.length === 1 ? `La lista ${listOf(created[0])} es nueva` : `Las listas ${created.map(listOf).join(", ")} son nuevas`} y el Excel no
          crea listas en SIESA: usa el plano.
        </p>
      )}
    </section>
  );
}

function MarkTogetherDialog({
  items,
  downloaded,
  onClose,
}: {
  items: QuotationSummary[];
  downloaded: Set<string>;
  onClose: () => void;
}) {
  const uploaded = useMarkAllUploaded();
  const count = items.length;
  // After a 409 these versions are no longer the ones waiting: sending them again would fail again.
  const stale = uploaded.error instanceof ApiError && uploaded.error.status === 409;
  // Said only when there was a general file: the lists may also have been loaded one by one.
  const missing = downloaded.size > 0 ? items.filter((item) => !downloaded.has(stampOf(item))) : [];
  const error = stale
    ? "No se marcó ninguna: alguna cambió o ya no estaba por cargar. La página se actualizó; descarga el archivo de nuevo antes de marcar."
    : uploaded.error
      ? errorMessage(uploaded.error)
      : null;

  const submit = () =>
    uploaded.mutate(
      items.map(({ id, version }) => ({ id, version })),
      {
        onSuccess: (marked) => {
          toast.success(
            marked.length === 1 ? "1 lista marcada como cargada en SIESA." : `${formatCount(marked.length)} listas marcadas como cargadas en SIESA.`
          );
          onClose();
        },
      }
    );

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !uploaded.isPending) onClose();
      }}
      isForm={false}
      title={count === 1 ? "¿Ya cargaste esta lista en SIESA?" : `¿Ya cargaste estas ${formatCount(count)} listas en SIESA?`}
    >
      <div className="space-y-4 text-sm">
        <ul aria-label="Listas que se marcan" className="max-h-64 divide-y divide-border overflow-y-auto rounded-md border border-border">
          {items.map((item) => (
            <li key={item.id} className="px-3 py-2">
              <span className="block break-words font-medium">{nameOf(item)}</span>
              <span className="font-mono text-[13px] text-text-secondary">Lista {listOf(item)}</span>
            </li>
          ))}
        </ul>
        {missing.length > 0 && !stale && (
          <p className="text-warning">
            {missing.length === 1 ? "No iba" : "No iban"} en el archivo general que descargaste: {missing.map((item) => `lista ${listOf(item)}`).join(", ")}.
          </p>
        )}
        {!stale && <p>Salen de «Por cargar» y no se puede deshacer.</p>}
        <DialogError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={uploaded.isPending} className="max-md:h-11">
            {stale ? "Cerrar" : "Cancelar"}
          </Button>
          {!stale && (
            <Button onClick={submit} disabled={uploaded.isPending} className="max-md:h-11">
              {uploaded.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CloudUpload aria-hidden="true" />} Sí, marcar{" "}
              {count === 1 ? "cargada" : "cargadas"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </Dialog>
  );
}

function ToLoadSection({
  id,
  title,
  query,
  basePath,
  canValidate,
  selection,
  subject,
  empty,
}: {
  id: string;
  title: string;
  query: ReturnType<typeof useQuotations>;
  /** Where each one opens: the list update's editor, or the quotation's inside this module. */
  basePath: string;
  canValidate: boolean;
  selection?: Selection;
  subject: string;
  empty: { title: string; text: string };
}) {
  if (query.isPending) return <TableSkeleton rows={3} label={`Cargando ${subject}`} />;
  if (query.isError && !query.data) {
    return <QuotationLoadError error={query.error} onRetry={() => void query.refetch()} subject={subject} />;
  }
  const items = query.data.items;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="text-base font-semibold">
        {title}
        {items.length > 0 && <span className="font-normal text-text-secondary"> · {formatCount(query.data.total)}</span>}
      </h2>
      {query.data.total > items.length && (
        <p className="text-[13px] text-text-secondary">
          Se muestran las primeras {formatCount(items.length)}. Las demás aparecen a medida que marcas estas como cargadas.
        </p>
      )}
      {items.length === 0 ? (
        <StatePanel icon={Inbox} title={empty.title}>
          {empty.text}
        </StatePanel>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {items.map((item) => (
            <ToLoadRow
              key={item.id}
              item={item}
              basePath={basePath}
              canValidate={canValidate}
              selection={selection}
              onDone={() => void query.refetch()}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ToLoadRow({
  item,
  basePath,
  canValidate,
  selection,
  onDone,
}: {
  item: QuotationSummary;
  basePath: string;
  canValidate: boolean;
  /** Present while several can go in one file; the row's own buttons are then the secondary way. */
  selection?: Selection;
  onDone: () => void;
}) {
  const isQuotation = !isListKind(item.kind);
  const uploaded = useMarkUploaded(item.id);
  const [downloading, setDownloading] = useState<"xlsx" | "txt" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const list = listOf(item);

  const download = async (kind: "xlsx" | "txt") => {
    setDownloading(kind);
    try {
      await (kind === "xlsx" ? downloadQuotationExcel(item.id) : downloadQuotationFlatFile(item.id));
    } catch (failure) {
      toast.error(errorMessage(failure), { duration: Infinity });
    } finally {
      setDownloading(null);
    }
  };

  const markLoaded = () =>
    uploaded.mutate(item.version, {
      onSuccess: () => {
        toast.success(`Lista ${list} marcada como cargada en SIESA.`);
        onDone();
      },
      onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
    });

  return (
    <li className="flex flex-col gap-3 px-3 py-3 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-start gap-1 md:gap-3">
        {selection && (
          <label className="flex shrink-0 cursor-pointer items-center justify-center max-md:-ml-3 max-md:-mt-2.5 max-md:size-11 md:mt-1">
            <input
              type="checkbox"
              checked={selection.has(item.id)}
              onChange={() => selection.toggle(item.id)}
              aria-label={`Incluir ${nameOf(item)}, lista ${list}`}
              className="size-4 accent-[var(--primary)] max-md:size-5"
            />
          </label>
        )}
        <div className="min-w-0 space-y-0.5">
          <Link
            href={`${basePath}/${item.id}`}
            className="block truncate font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {nameOf(item)}
          </Link>
          <p className="text-[13px] text-text-secondary">
            <span className="font-mono">Lista {list}</span>
            {isQuotation && item.list_action_label ? ` · ${item.list_action_label}` : ""} · {formatCount(item.changed_count)}{" "}
            {item.changed_count === 1 ? "precio nuevo" : "precios nuevos"}
            {item.validated_at ? ` · validada el ${formatDateTime(item.validated_at)}` : ""}
          </p>
          {activationPassed(item.activation_date) && <p className="text-[13px] text-warning">{ACTIVATION_PASSED_TEXT}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 md:shrink-0 md:justify-end">
        <Button variant="outline" size="sm" onClick={() => void download("xlsx")} disabled={downloading !== null} className="max-md:h-11">
          {downloading === "xlsx" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />} Excel SIESA
        </Button>
        <Button variant="outline" size="sm" onClick={() => void download("txt")} disabled={downloading !== null} className="max-md:h-11">
          {downloading === "txt" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />} Plano SIESA
        </Button>
        {/* Loaded cannot be undone, so it asks once more, in place. */}
        {canValidate &&
          (confirming ? (
            <span role="group" aria-label={`Confirmar que la lista ${list} ya está cargada`} className="flex flex-wrap items-center gap-2">
              <span className="text-[13px]">¿Ya la cargaste en SIESA?</span>
              <Button size="sm" onClick={markLoaded} disabled={uploaded.isPending} className="max-md:h-11">
                {uploaded.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileCheck2 aria-hidden="true" />} Sí, marcar cargada
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={uploaded.isPending} className="max-md:h-11">
                Cancelar
              </Button>
            </span>
          ) : (
            <Button variant={selection ? "outline" : "primary"} size="sm" onClick={() => setConfirming(true)} className="max-md:h-11">
              <FileCheck2 aria-hidden="true" /> Marcar cargada
            </Button>
          ))}
      </div>
    </li>
  );
}
