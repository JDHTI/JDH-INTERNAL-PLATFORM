"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, CloudUpload, FileCheck2, FileSpreadsheet, FileText, History, Inbox, Loader2 } from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useActiveArea } from "@/features/areas/hooks/use-areas";

import { useCreateAllLoads, useCreateLoad, useLiquorUpdates, useLoads, useStaging } from "../hooks/use-list-review";
import { useQuotationPermissions } from "../hooks/use-quotations";
import { formatCount, formatDateTime, formatDay, formatMoney, formatVariation } from "../lib/format";
import { downloadAllStagingFile, downloadStagingFile } from "../services/quotations.service";
import type { ListKind, StagedList } from "../types/quotations.types";
import { LiquorToLoad, isLiquorToLoad } from "./liquor-updates";
import { QuotationLoadError } from "./quotations-gate";
import { tomorrow } from "./review-dialogs";

/**
 * What was validated and is not in SIESA yet, list by list. Whoever validates
 * picks the activation date, downloads the list's two SIESA pages (prices and
 * value taxes), or one file with every list when several wait (API #205),
 * loads them, and marks them loaded: the items leave this page and the load
 * stays in «Historial de cargas», a paged dialog kept out of the way. Each
 * list's table folds under its header. In Listas principales the liquor tax
 * changes wait here as well, each with its own files.
 */
export default function StagingView({
  kind,
  basePath,
  legacy = false,
}: {
  kind: ListKind;
  basePath: string;
  /**
   * A list update no longer validates item by item: what it staged before the change is
   * emptied here, under its own heading, and nothing shows when there is none left.
   */
  legacy?: boolean;
}) {
  const staging = useStaging(kind);
  const canValidate = useQuotationPermissions(kind).data?.can_validate === true;
  const [showingHistory, setShowingHistory] = useState(false);
  // Lists whose table is hidden: the header with its buttons stays.
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  // The liquor tax changes of the main lists wait here too, with their own files.
  const withLiquor = kind === "principal" && !legacy;
  const liquor = useLiquorUpdates(withLiquor);
  const { area } = useActiveArea();
  const canManageLiquor = area?.myModules["impuesto-licor"] === "manage";
  const [activation, setActivation] = useState(tomorrow());
  const dateId = useId();
  const today = toIso(new Date());

  if (staging.isPending || (withLiquor && liquor.isPending)) return <TableSkeleton rows={6} label="Cargando lo que está por cargar" />;
  if (staging.isError && !staging.data) {
    return <QuotationLoadError error={staging.error} onRetry={() => void staging.refetch()} subject="lo que está por cargar" />;
  }
  const groups = staging.data;
  const total = groups.reduce((sum, group) => sum + group.item_count, 0);
  // With one list its own buttons are the whole file; the combined ones would repeat them.
  const several = groups.length > 1;
  const liquorToLoad = withLiquor ? (liquor.data ?? []).filter(isLiquorToLoad) : [];
  const allCollapsed = groups.length > 0 && groups.every((group) => collapsed.has(group.price_list_id));
  const toggleList = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="space-y-6">
      {/* The history and the tables' switch stay above, small: the pending lists are what this page is for. */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {groups.length > 1 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(groups.map((group) => group.price_list_id)))}
            className="max-md:h-11"
          >
            {allCollapsed ? <ChevronsUpDown aria-hidden="true" /> : <ChevronsDownUp aria-hidden="true" />}
            {allCollapsed ? "Mostrar las tablas" : "Ocultar las tablas"}
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setShowingHistory(true)} className="max-md:h-11">
          <History aria-hidden="true" /> Historial de cargas
        </Button>
      </div>
      {legacy && groups.length > 0 && (
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">Ítems validados antes del cambio</h2>
          <p className="text-[13px] text-text-secondary">
            Se validaron uno por uno antes de que las actualizaciones se validaran completas. Cárgalos para vaciar esta sección; no
            entran ítems nuevos.
          </p>
        </div>
      )}
      {withLiquor && liquor.isError && (
        <p role="alert" className="text-sm text-danger">No se pudieron leer los cambios del impuesto licor: {errorMessage(liquor.error)}</p>
      )}
      {legacy && groups.length === 0 ? null : groups.length === 0 && liquorToLoad.length === 0 ? (
        <StatePanel icon={Inbox} title="No hay nada por cargar">
          Cuando quien valida acepte ítems de una actualización, aparecerán aquí agrupados por lista para descargar sus archivos
          y cargarlos en SIESA.{withLiquor && " Los cambios del impuesto licor también esperan aquí su carga."}
        </StatePanel>
      ) : (
        <>
          {groups.length > 0 && (
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-border bg-surface p-3">
              <p className="text-sm">
                <span className="font-semibold tabular-nums">{formatCount(total)}</span> {total === 1 ? "ítem validado" : "ítems validados"} en{" "}
                <span className="font-semibold tabular-nums">{formatCount(groups.length)}</span> {groups.length === 1 ? "lista" : "listas"}.
                {!canValidate && " Quien valida descarga los archivos y los carga en SIESA."}
                {canValidate && several && (
                  <span className="block text-[13px] text-text-secondary">
                    Un solo archivo con todas las listas. Para actualizar solo una, usa los botones de su lista.
                  </span>
                )}
              </p>
              {canValidate && (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="space-y-1">
                    <label htmlFor={dateId} className="block text-xs text-text-secondary">Fecha de activación en SIESA</label>
                    <Input
                      id={dateId}
                      type="date"
                      value={activation}
                      min={today}
                      onChange={(event) => setActivation(event.target.value)}
                      className="w-44 max-md:h-11"
                    />
                  </div>
                  {several && <AllListsActions kind={kind} groups={groups} activation={activation} />}
                </div>
              )}
            </div>
          )}
          {groups.map((group) => (
            <StagedListCard
              key={group.price_list_id}
              kind={kind}
              group={group}
              basePath={basePath}
              canValidate={canValidate}
              activation={activation}
              secondary={several}
              open={!collapsed.has(group.price_list_id)}
              onToggle={() => toggleList(group.price_list_id)}
            />
          ))}
          <LiquorToLoad items={liquorToLoad} canManage={canManageLiquor} />
        </>
      )}

      <LoadsHistoryDialog
        kind={kind}
        title={legacy ? "Historial de cargas por ítem" : "Historial de cargas"}
        open={showingHistory}
        onOpenChange={setShowingHistory}
      />
    </div>
  );
}

const HISTORY_PAGE = 10;

/**
 * The loads marked in SIESA, kept out of the way in a dialog (like the liquor tax's history):
 * one compact row per load, newest first, ten per page. The API sends them all; they are paged here.
 */
function LoadsHistoryDialog({
  kind,
  title,
  open,
  onOpenChange,
}: {
  kind: ListKind;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const loads = useLoads(kind);
  const [page, setPage] = useState(1);
  const items = loads.data ?? [];
  const shown = items.slice((page - 1) * HISTORY_PAGE, page * HISTORY_PAGE);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPage(1);
        onOpenChange(next);
      }}
      isForm={false}
      wide
      title={title}
      description="Cada carga marcada en SIESA: la lista, cuántos ítems, la fecha de activación y quién la marcó."
    >
      {loads.isPending ? (
        <TableSkeleton rows={4} label="Cargando el historial de cargas" />
      ) : loads.isError ? (
        <p role="alert" className="text-sm text-danger">{errorMessage(loads.error)}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-text-secondary">Aún no se ha marcado ninguna carga.</p>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-max text-left text-[13px]">
              <caption className="sr-only">{title}</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-1.5">Lista</th>
                  <th scope="col" className="px-3 py-1.5 text-right">Ítems</th>
                  <th scope="col" className="px-3 py-1.5">Activación</th>
                  <th scope="col" className="px-3 py-1.5">Marcó la carga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((load) => (
                  <tr key={load.id}>
                    <td className="max-w-64 px-3 py-1.5">
                      <span className="block truncate" title={load.price_list_name ?? undefined}>
                        <span className="font-mono">{load.price_list_id}</span>
                        {load.price_list_name && <span className="text-text-secondary"> · {load.price_list_name}</span>}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatCount(load.line_count)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{formatDay(load.activation_date)}</td>
                    <td className="px-3 py-1.5">
                      <span className="block">{load.created_by}</span>
                      <span className="block text-xs text-text-secondary">{formatDateTime(load.created_at)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} size={HISTORY_PAGE} total={items.length} count={shown.length} onPageChange={setPage} />
        </div>
      )}
    </Dialog>
  );
}

function StagedListCard({
  kind,
  group,
  basePath,
  canValidate,
  activation,
  secondary,
  open,
  onToggle,
}: {
  kind: ListKind;
  group: StagedList;
  basePath: string;
  canValidate: boolean;
  activation: string;
  /** Under the buttons for every list: this list's load is the secondary way, to update it alone. */
  secondary: boolean;
  /** Whether its items' table shows; the header and its buttons always do. */
  open: boolean;
  onToggle: () => void;
}) {
  const [downloading, setDownloading] = useState<"xlsx" | "txt" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();
  const tableId = useId();

  const download = async (format: "xlsx" | "txt") => {
    setDownloading(format);
    try {
      await downloadStagingFile(kind, group.price_list_id, format, activation);
    } catch (failure) {
      toast.error(errorMessage(failure), { duration: Infinity });
    } finally {
      setDownloading(null);
    }
  };

  return (
    <section aria-labelledby={titleId} className="space-y-2 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={titleId} className="text-base font-semibold">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={tableId}
            className="inline-flex items-center gap-1.5 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
          >
            <ChevronDown
              className={cn("size-4 shrink-0 text-text-secondary transition-transform duration-150 motion-reduce:transition-none", !open && "-rotate-90")}
              aria-hidden="true"
            />
            <span>
              <span className="font-mono">Lista {group.price_list_id}</span>
              {group.price_list_name && <span className="font-normal text-text-secondary"> · {group.price_list_name}</span>}
              <span className="ml-2 text-sm font-normal tabular-nums text-text-secondary">
                {formatCount(group.item_count)} {group.item_count === 1 ? "ítem" : "ítems"}
              </span>
              <span className="sr-only">{open ? ", ocultar sus ítems" : ", ver sus ítems"}</span>
            </span>
          </button>
        </h2>
        {canValidate && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void download("xlsx")} disabled={downloading !== null} className="max-md:h-11">
              {downloading === "xlsx" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
              Excel SIESA
            </Button>
            <Button variant="outline" onClick={() => void download("txt")} disabled={downloading !== null} className="max-md:h-11">
              {downloading === "txt" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
              Plano SIESA
            </Button>
            <Button variant={secondary ? "outline" : "primary"} onClick={() => setConfirming(true)} className="max-md:h-11">
              <FileCheck2 aria-hidden="true" /> Marcar cargada
            </Button>
          </div>
        )}
      </div>
      <div id={tableId} hidden={!open} className="relative overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-max text-left text-sm">
          <caption className="sr-only">Ítems por cargar de la lista {group.price_list_id}</caption>
          <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2">Referencia</th>
              <th scope="col" className="px-3 py-2 text-right">Precio actual</th>
              <th scope="col" className="px-3 py-2 text-right">Precio nuevo</th>
              <th scope="col" className="px-3 py-2 text-right">Var.</th>
              <th scope="col" className="px-3 py-2 text-right">Imp. consumo</th>
              <th scope="col" className="px-3 py-2">Validó</th>
              <th scope="col" className="px-3 py-2">Observación</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {group.items.map((item) => (
              <tr key={item.line_id}>
                <td className="max-w-80 px-3 py-2">
                  <Link
                    href={
                      kind === "principal"
                        ? `${basePath}?lista=${encodeURIComponent(group.price_list_id)}&q=${encodeURIComponent(item.sku)}`
                        : `${basePath}/${item.quotation_id}`
                    }
                    className="block truncate font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    title={`Abrir la actualización${item.quotation_name ? ` de ${item.quotation_name}` : ""}`}
                  >
                    {item.description ?? item.sku}
                  </Link>
                  <span className="block font-mono text-[13px] text-text-secondary">
                    SKU {item.sku}
                    {item.unit ? ` · ${item.unit}` : ""}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{item.current_price === null ? "—" : formatMoney(item.current_price)}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatMoney(item.new_price)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{item.variation_pct === null ? "—" : formatVariation(item.variation_pct)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{item.value_tax_amount === null ? "—" : formatMoney(item.value_tax_amount)}</td>
                <td className="px-3 py-2 text-[13px]">
                  {item.validated_by ?? "—"}
                  {item.validated_at && <span className="block text-text-secondary">{formatDateTime(item.validated_at)}</span>}
                </td>
                <td className="max-w-64 px-3 py-2 text-[13px]">
                  <span className="line-clamp-2" title={item.note ?? undefined}>{item.note ?? <span className="text-text-secondary">—</span>}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <LoadDialog kind={kind} group={group} activation={activation} open={confirming} onOpenChange={setConfirming} />
    </section>
  );
}

/** The one file with every list pending, and its load: a load per list, all or none. */
function AllListsActions({ kind, groups, activation }: { kind: ListKind; groups: StagedList[]; activation: string }) {
  const [downloading, setDownloading] = useState<"xlsx" | "txt" | null>(null);
  const [confirming, setConfirming] = useState(false);

  const download = async (format: "xlsx" | "txt") => {
    setDownloading(format);
    try {
      await downloadAllStagingFile(kind, format, activation);
    } catch (failure) {
      toast.error(errorMessage(failure), { duration: Infinity });
    } finally {
      setDownloading(null);
    }
  };

  return (
    <>
      <Button variant="outline" onClick={() => void download("xlsx")} disabled={downloading !== null} className="max-md:h-11">
        {downloading === "xlsx" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
        Excel general
      </Button>
      <Button variant="outline" onClick={() => void download("txt")} disabled={downloading !== null} className="max-md:h-11">
        {downloading === "txt" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
        Plano general
      </Button>
      <Button onClick={() => setConfirming(true)} className="max-md:h-11">
        <FileCheck2 aria-hidden="true" /> Marcar todas cargadas
      </Button>
      <LoadAllDialog kind={kind} groups={groups} activation={activation} open={confirming} onOpenChange={setConfirming} />
    </>
  );
}

function LoadAllDialog({
  kind,
  groups,
  activation,
  open,
  onOpenChange,
}: {
  kind: ListKind;
  groups: StagedList[];
  activation: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const load = useCreateAllLoads(kind);
  const [error, setError] = useState<string | null>(null);
  const total = groups.reduce((sum, group) => sum + group.item_count, 0);
  const submit = () => {
    setError(null);
    load.mutate(
      { lineIds: groups.flatMap((group) => group.items.map((item) => item.line_id)), activationDate: activation },
      {
        onSuccess: (result) => {
          const items = result.reduce((sum, item) => sum + item.line_count, 0);
          toast.success(`Carga registrada: ${formatCount(result.length)} listas, ${formatCount(items)} ítems.`);
          onOpenChange(false);
        },
        onError: (failure) =>
          setError(
            failure instanceof ApiError && failure.status === 409
              ? "Algún ítem ya no estaba por cargar, así que no se marcó ninguna lista. «Por cargar» se actualizó: descarga el archivo de nuevo antes de marcar."
              : errorMessage(failure)
          ),
      }
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && load.isPending) return;
        setError(null);
        onOpenChange(next);
      }}
      isForm={false}
      title={`¿Ya cargaste las ${formatCount(groups.length)} listas en SIESA?`}
    >
      <div className="space-y-4 text-sm">
        <p>
          Se marcan como cargados los {formatCount(total)} ítems de todas las listas, con activación el {formatDay(activation)}. Salen de
          «Por cargar» y queda una carga por lista en el historial. Usa la misma fecha del archivo que cargaste.
        </p>
        <DialogError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={load.isPending} className="max-md:h-11">
            Cancelar
          </Button>
          <Button onClick={submit} disabled={load.isPending} className="max-md:h-11">
            {load.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CloudUpload aria-hidden="true" />} Marcar todas cargadas
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
}

/** The validator says the downloaded files are in SIESA; exactly the items on screen go. */
function LoadDialog({
  kind,
  group,
  activation,
  open,
  onOpenChange,
}: {
  kind: ListKind;
  group: StagedList;
  activation: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const load = useCreateLoad(kind);
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    setError(null);
    load.mutate(
      { priceListId: group.price_list_id, lineIds: group.items.map((item) => item.line_id), activationDate: activation },
      {
        onSuccess: (result) => {
          toast.success(`Carga de la lista ${result.price_list_id} registrada: ${formatCount(result.line_count)} ítems.`);
          onOpenChange(false);
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && load.isPending) return;
        setError(null);
        onOpenChange(next);
      }}
      isForm={false}
      title={`¿Ya cargaste la lista ${group.price_list_id} en SIESA?`}
    >
      <div className="space-y-4 text-sm">
        <p>
          Se marcan como cargados los {formatCount(group.item_count)} ítems de esta lista, con activación el {formatDay(activation)}. Salen de
          «Por cargar» y la carga queda en el historial. Usa la misma fecha de los archivos que cargaste.
        </p>
        <DialogError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={load.isPending} className="max-md:h-11">
            Cancelar
          </Button>
          <Button onClick={submit} disabled={load.isPending} className="max-md:h-11">
            {load.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CloudUpload aria-hidden="true" />} Marcar cargada
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
}
