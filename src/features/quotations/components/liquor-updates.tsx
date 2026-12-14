"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { CloudUpload, FileCheck2, FileSpreadsheet, FileText, Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";

import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge, type BadgeTone } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { toIso } from "@/shared/lib/iso-date";

import { useLiquorReview, useLiquorUpdates } from "../hooks/use-list-review";
import { formatCount, formatDateTime, formatDay, formatMoney } from "../lib/format";
import { downloadLiquorFile } from "../services/liquor.service";
import type { LiquorUpdate, LiquorUpdateStatus } from "../types/liquor.types";

const STATUS_TONE: Record<LiquorUpdateStatus, BadgeTone> = {
  pendiente_validacion: "warning",
  pendiente_carga: "info",
  cargada: "success",
  devuelta: "neutral",
};

/** A change whose files wait to be loaded in SIESA; everything else is history. */
export const isLiquorToLoad = (item: LiquorUpdate) => item.status === "pendiente_carga";

/** The local day of a timestamp: `formatDay` alone reads the UTC date, a day ahead after 7 p.m. in Bogotá. */
const localDay = (stamp: string) => formatDay(toIso(new Date(stamp)));

const products = (count: number) => `${formatCount(count)} ${count === 1 ? "producto" : "productos"}`;

/**
 * The liquor tax changes waiting for SIESA, in «Por cargar» with the main lists' items: each
 * with its two files, «Marcar cargado» and «Anular». Nothing shows when none waits.
 */
export function LiquorToLoad({ items, canManage }: { items: LiquorUpdate[]; canManage: boolean }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="liquor-to-load-title" className="space-y-2">
      <div className="space-y-0.5">
        <h2 id="liquor-to-load-title" className="text-base font-semibold">
          Impuesto licor <span className="font-normal tabular-nums text-text-secondary">· {formatCount(items.length)}</span>
        </h2>
        <p className="text-[13px] text-text-secondary">
          Cambios del impuesto con sus archivos listos. Al marcarlos cargados, el maestro de márgenes toma los valores nuevos.
          {!canManage && " Los cargan los colaboradores del impuesto licor."}
        </p>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <LiquorToLoadCard key={item.id} item={item} canManage={canManage} />
        ))}
      </ul>
    </section>
  );
}

function useLiquorDownload(item: LiquorUpdate) {
  const [downloading, setDownloading] = useState<"xlsx" | "txt" | null>(null);
  const download = async (format: "xlsx" | "txt") => {
    setDownloading(format);
    try {
      await downloadLiquorFile(item.id, format);
    } catch (failure) {
      toast.error(errorMessage(failure), { duration: Infinity });
    } finally {
      setDownloading(null);
    }
  };
  return { downloading, download };
}

function DownloadButtons({ item }: { item: LiquorUpdate }) {
  const { downloading, download } = useLiquorDownload(item);
  return (
    <>
      <Button variant="outline" onClick={() => void download("xlsx")} disabled={downloading !== null} className="max-md:h-11">
        {downloading === "xlsx" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
        Excel SIESA
      </Button>
      <Button variant="outline" onClick={() => void download("txt")} disabled={downloading !== null} className="max-md:h-11">
        {downloading === "txt" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
        Plano SIESA
      </Button>
    </>
  );
}

function LiquorToLoadCard({ item, canManage }: { item: LiquorUpdate; canManage: boolean }) {
  const review = useLiquorReview();
  const [cancelling, setCancelling] = useState(false);
  const titleId = useId();
  const markUploaded = () =>
    review.mutate(
      { kind: "uploaded", item },
      {
        onSuccess: () => toast.success("Cambio marcado como cargado. El maestro de márgenes tomó los valores nuevos."),
        onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
      }
    );
  return (
    <li aria-labelledby={titleId} className="space-y-2 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p id={titleId} className="text-sm font-medium">
            {products(item.changes.length)}
            {item.row_count > 0 && (
              <span className="font-normal tabular-nums text-text-secondary">
                {" "}
                · {formatCount(item.row_count)} precios en {formatCount(item.list_count)} listas
              </span>
            )}
          </p>
          <p className="text-[13px] text-text-secondary">
            Hizo {item.created_by} · {formatDateTime(item.created_at)}
            {item.activation_date && ` · activa el ${formatDay(item.activation_date)}`}
          </p>
          {item.note && <p className="text-[13px]">Motivo: {item.note}</p>}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <DownloadButtons item={item} />
            <Button onClick={markUploaded} disabled={review.isPending} className="max-md:h-11">
              {review.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileCheck2 aria-hidden="true" />} Marcar cargado
            </Button>
            <Button variant="ghost" onClick={() => setCancelling(true)} disabled={review.isPending} className="max-md:h-11">
              <Undo2 aria-hidden="true" /> Anular
            </Button>
          </div>
        )}
      </div>
      <ChangesTable item={item} />
      <CancelLiquorDialog item={item} open={cancelling} onOpenChange={setCancelling} />
    </li>
  );
}

/**
 * Every liquor tax change already closed (loaded or cancelled) in one table, a row each; the
 * values open in a dialog. What still waits for SIESA is in «Por cargar», and a line says so.
 */
export function LiquorHistory({ canManage, toLoadHref }: { canManage: boolean; toLoadHref: string }) {
  const updates = useLiquorUpdates();
  const [open, setOpen] = useState<LiquorUpdate | null>(null);
  const pending = updates.data?.filter(isLiquorToLoad) ?? [];
  const history = updates.data?.filter((item) => !isLiquorToLoad(item)) ?? [];

  return (
    <section aria-labelledby="liquor-history-title" className="space-y-2">
      <h2 id="liquor-history-title" className="text-base font-semibold">Historial de cambios</h2>
      {pending.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <CloudUpload className="size-4 text-text-secondary" aria-hidden="true" />
          {pending.length === 1 ? "Un cambio espera" : `${formatCount(pending.length)} cambios esperan`} su carga en SIESA.
          <Link
            href={toLoadHref}
            className="font-medium text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Ir a Por cargar
          </Link>
        </p>
      )}
      {updates.isPending ? (
        <TableSkeleton rows={3} label="Cargando el historial del impuesto" />
      ) : updates.isError ? (
        <p role="alert" className="text-sm text-danger">{errorMessage(updates.error)}</p>
      ) : history.length === 0 ? (
        <p className="text-sm text-text-secondary">Aún no hay cambios cargados ni anulados.</p>
      ) : (
        <div className="relative overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-max text-left text-sm">
            <caption className="sr-only">Historial de cambios del impuesto licor</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2">Productos</th>
                <th scope="col" className="px-3 py-2 text-right">Precios</th>
                <th scope="col" className="px-3 py-2">Activación</th>
                <th scope="col" className="px-3 py-2">Hizo</th>
                <th scope="col" className="px-3 py-2">Cierre</th>
                <th scope="col" className="px-3 py-2"><span className="sr-only">Detalle</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <Badge tone={STATUS_TONE[item.status]} className="px-1.5 py-0 text-xs">{item.status_label}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex max-w-64 gap-1" title={item.changes.map((change) => change.description ?? change.sku).join(", ")}>
                      <span className="truncate">{item.changes[0]?.description ?? item.changes[0]?.sku}</span>
                      {item.changes.length > 1 && (
                        <span className="shrink-0 text-text-secondary">y {formatCount(item.changes.length - 1)} más</span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.row_count > 0 ? (
                      <>
                        {formatCount(item.row_count)} <span className="text-text-secondary">en {formatCount(item.list_count)} listas</span>
                      </>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{item.activation_date ? formatDay(item.activation_date) : "—"}</td>
                  <td className="px-3 py-2 text-[13px]">
                    <span className="block">{item.created_by}</span>
                    <span className="block tabular-nums text-text-secondary" title={formatDateTime(item.created_at)}>
                      {localDay(item.created_at)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-[13px]">
                    <Closing item={item} />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setOpen(item)} className="max-md:h-11">
                      Ver<span className="sr-only"> el cambio de {formatDateTime(item.created_at)}</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <HistoryDialog item={open} canManage={canManage} onClose={() => setOpen(null)} />
    </section>
  );
}

/** Who closed it: who loaded it, or the cancellation and its reason. */
function Closing({ item }: { item: LiquorUpdate }) {
  if (item.status === "cargada") {
    return (
      <>
        <span className="block">Cargó {item.uploaded_by ?? "—"}</span>
        {item.uploaded_at && (
          <span className="block tabular-nums text-text-secondary" title={formatDateTime(item.uploaded_at)}>
            {localDay(item.uploaded_at)}
          </span>
        )}
      </>
    );
  }
  if (item.status === "devuelta") {
    return (
      <>
        <span className="block">Anulado</span>
        <span className="block max-w-56 truncate text-text-secondary" title={item.review_note ?? undefined}>
          {item.review_note ?? "Sin motivo"}
        </span>
      </>
    );
  }
  return <span className="text-text-secondary">—</span>;
}

function HistoryDialog({ item, canManage, onClose }: { item: LiquorUpdate | null; canManage: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(next) => !next && onClose()}
      isForm={false}
      wide
      title={item ? `Cambio del ${formatDateTime(item.created_at)}` : "Cambio del impuesto"}
      description={
        item
          ? `${item.status_label} · hizo ${item.created_by}${item.activation_date ? ` · activa el ${formatDay(item.activation_date)}` : ""}`
          : undefined
      }
    >
      {item && (
        <div className="space-y-3 text-sm">
          {item.note && <p>Motivo: {item.note}</p>}
          {item.review_note && <p>Anulado: {item.review_note}</p>}
          <ChangesTable item={item} />
          <DialogFooter>
            {item.status === "cargada" && canManage && <DownloadButtons item={item} />}
            <Button variant="outline" onClick={onClose} className="max-md:h-11">Cerrar</Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}

function ChangesTable({ item }: { item: LiquorUpdate }) {
  return (
    // `relative`: the screen-reader words in the cells stay inside the scroll box instead of widening the page.
    <div className="relative overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-max text-left text-[13px] tabular-nums">
        <caption className="sr-only">Valores del cambio</caption>
        <thead className="bg-canvas-subtle text-xs text-text-secondary">
          <tr>
            <th scope="col" className="px-2 py-1.5">Producto</th>
            <th scope="col" className="px-2 py-1.5 text-right">Nacional</th>
            <th scope="col" className="px-2 py-1.5 text-right">Costa</th>
            <th scope="col" className="px-2 py-1.5 text-right">Listas</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {item.changes.map((change) => (
            <tr key={change.sku}>
              <td className="px-2 py-1.5">
                {change.description ?? change.sku} <span className="font-mono text-text-secondary">· {change.sku}</span>
              </td>
              <td className="px-2 py-1.5 text-right">
                <Change before={change.previous_national} after={change.national} />
              </td>
              <td className="px-2 py-1.5 text-right">
                <Change before={change.previous_coast} after={change.coast} />
              </td>
              <td className="px-2 py-1.5 text-right">{formatCount(change.lists)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Change({ before, after }: { before: string | null; after: string }) {
  const same = toNumber(before) === toNumber(after);
  return (
    <span className="whitespace-nowrap">
      {!same && (
        <>
          <span className="text-text-secondary line-through">{before === null ? "sin valor" : formatMoney(before)}</span>{" "}
          <span className="sr-only">pasa a</span>
        </>
      )}
      <span className="font-semibold">{formatMoney(after)}</span>
    </span>
  );
}

/** A change whose files were not loaded: it stops counting and its files no longer download. */
function CancelLiquorDialog({ item, open, onOpenChange }: { item: LiquorUpdate; open: boolean; onOpenChange: (open: boolean) => void }) {
  const review = useLiquorReview();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const noteId = useId();
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    review.mutate(
      { kind: "cancel", item, note },
      {
        onSuccess: () => {
          toast.success("Cambio anulado. No cargues sus archivos.");
          onOpenChange(false);
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !review.isPending && onOpenChange(next)}
      isForm
      title="¿Anular el cambio del impuesto?"
      description="Solo si sus archivos no se cargaron en SIESA. Deja de contar y sus archivos ya no se descargan."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1">
          <label htmlFor={noteId} className="block text-sm font-medium">Motivo (opcional)</label>
          <textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          />
        </div>
        <DialogError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={review.isPending} className="max-md:h-11">Cancelar</Button>
          <Button type="submit" disabled={review.isPending} className="max-md:h-11">
            {review.isPending && <Loader2 className="animate-spin" aria-hidden="true" />} Anular
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
