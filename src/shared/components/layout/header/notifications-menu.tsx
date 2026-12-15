"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Download, Paperclip, X } from "lucide-react";
import { toast } from "sonner";

import { useNotificationsLiveStatus } from "@/features/notifications/components/notifications-live-provider";
import {
  useDismiss,
  useDismissAll,
  useDismissRead,
  useMarkAllRead,
  useMarkRead,
  useNotificationFeed,
  useUnreadCount,
} from "@/features/notifications/hooks/use-notifications";
import { formatCount, formatExact, formatSince } from "@/features/notifications/lib/format";
import { downloadAttachment } from "@/features/notifications/services/notifications.service";
import {
  attachmentOf,
  type LiveStatus,
  type NotificationAttachment,
  type NotificationItem,
} from "@/features/notifications/types/notification.types";
import { formatBytes } from "@/shared/lib/format";
import { useDismissablePanel } from "@/shared/hooks/use-dismissable-panel";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";
import { headerIconButtonClass } from "./header-icon-button";

const SCOPE = "workspace";

const panelActionClass = cn(
  "rounded-sm text-xs font-medium text-sidebar-foreground underline-offset-2",
  "hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground",
  "disabled:opacity-60"
);

/** What the bell says when the socket is not keeping it current. */
function liveNote(status: LiveStatus): string | null {
  if (status === "live" || status === "connecting") return null;
  if (status === "unauthenticated") return "Tu sesión venció. Recarga la página para seguir recibiendo avisos.";
  return "Sin conexión en tiempo real. Los avisos se revisan cada 2 minutos.";
}

/**
 * The workspace bell: the notices of the modules (PQRSF, action plans and the
 * platform's own), counted on the chip and kept current by the tab's socket.
 * The general view's bell is the intranet's and lives apart.
 */
export default function NotificationsMenu() {
  const panelId = useId();
  const { containerRef, triggerRef, isOpen, setIsOpen } = useDismissablePanel<HTMLDivElement>();
  const unread = useUnreadCount(SCOPE).data?.no_leidas ?? 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        aria-label={unread > 0 ? `Notificaciones, ${unread} sin leer` : "Notificaciones"}
        className={cn(
          headerIconButtonClass,
          "relative",
          isOpen && "bg-sidebar-hover text-sidebar-foreground"
        )}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center",
              "rounded-sm bg-sidebar-foreground px-1 text-[10px] leading-none font-semibold text-sidebar tabular-nums"
            )}
          >
            {formatCount(unread)}
          </span>
        )}
      </button>

      {isOpen && <NotificationsPanel panelId={panelId} unread={unread} onClose={() => setIsOpen(false)} />}
    </div>
  );
}

function NotificationsPanel({
  panelId,
  unread,
  onClose,
}: {
  panelId: string;
  unread: number;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const status = useNotificationsLiveStatus();
  const feed = useNotificationFeed(SCOPE, true);
  const markRead = useMarkRead(SCOPE);
  const markAllRead = useMarkAllRead(SCOPE);
  const dismiss = useDismiss(SCOPE);
  const dismissRead = useDismissRead(SCOPE);
  const dismissAll = useDismissAll(SCOPE);

  const items = feed.data?.items ?? [];
  const total = feed.data?.total ?? 0;
  const hasRead = items.some((item) => item.leida);
  const note = liveNote(status);

  const open = (item: NotificationItem) => {
    if (!item.leida) markRead.mutate(item.id);
    onClose();
  };

  const remove = (item: NotificationItem) => {
    // The row and its button go away; the panel keeps the focus instead of the page.
    panelRef.current?.focus();
    dismiss.mutate(item.id);
  };

  const emptyBell = () => {
    const unreadNote = unread > 0 ? ", incluidas las no leídas" : "";
    const what = total === 1 ? "Se eliminará 1 notificación" : `Se eliminarán ${total} notificaciones`;
    if (!window.confirm(`${what}${unreadNote}. No se pueden recuperar.`)) return;
    panelRef.current?.focus();
    dismissAll.mutate();
  };

  return (
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label="Notificaciones"
      tabIndex={-1}
      className={cn(
        // On a phone the bell is not at the edge: the panel spans the screen under the header.
        "fixed inset-x-3 top-20 z-50 overflow-hidden rounded-md outline-none",
        "sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96",
        "border border-sidebar-border bg-sidebar shadow-lg"
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-sidebar-border px-3 py-2">
        <h2 className="text-sm font-semibold text-sidebar-foreground">Notificaciones</h2>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            className={cn(panelActionClass, "max-sm:py-3")}
          >
            Marcar todas como leídas
          </button>
        )}
      </div>

      {note && (
        <p className="border-b border-sidebar-border px-3 py-2 text-[11px] text-sidebar-muted">{note}</p>
      )}

      <div className="max-h-[min(28rem,calc(100dvh-10rem))] overflow-y-auto">
        {feed.data ? (
          items.length === 0 ? (
            <EmptyState />
          ) : (
            <ul>
              {items.map((item) => (
                <NotificationRow key={item.id} item={item} onOpen={open} onDismiss={remove} />
              ))}
            </ul>
          )
        ) : feed.isError ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <p className="text-sm text-sidebar-foreground">No se pudieron cargar los avisos.</p>
            <p className="text-xs text-sidebar-muted">{errorMessage(feed.error)}</p>
            <button
              type="button"
              onClick={() => void feed.refetch()}
              className={cn(
                "mt-1 h-9 rounded-md border border-sidebar-border-control px-3 text-sm font-medium",
                "text-sidebar-foreground hover:bg-sidebar-hover",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground"
              )}
            >
              Reintentar
            </button>
          </div>
        ) : (
          <LoadingRows />
        )}
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-sidebar-border px-3 py-2">
          <p className="text-[11px] text-sidebar-muted">
            {total > items.length ? `Ves los ${items.length} más recientes de ${total}.` : ""}
          </p>
          <div className="flex shrink-0 gap-3">
            {hasRead && (
              <button
                type="button"
                onClick={() => dismissRead.mutate()}
                disabled={dismissRead.isPending || dismissAll.isPending}
                className={cn(panelActionClass, "max-sm:py-3")}
              >
                Eliminar las leídas
              </button>
            )}
            <button
              type="button"
              onClick={emptyBell}
              disabled={dismissAll.isPending}
              className={cn(panelActionClass, "max-sm:py-3")}
            >
              Vaciar la bandeja
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationRow({
  item,
  onOpen,
  onDismiss,
}: {
  item: NotificationItem;
  onOpen: (item: NotificationItem) => void;
  onDismiss: (item: NotificationItem) => void;
}) {
  const unread = !item.leida;
  const attachment = attachmentOf(item);
  return (
    <li
      className={cn(
        "flex items-start gap-2 border-b border-sidebar-border py-2 pr-1.5 pl-3 last:border-b-0",
        unread && "bg-sidebar-subtle"
      )}
    >
      {/* The dot repeats what the weight and the hidden «Sin leer» already say. */}
      <span
        aria-hidden="true"
        className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-sidebar-foreground" : "bg-transparent")}
      />
      <div className="min-w-0 flex-1">
      <Link
        href={item.href}
        onClick={() => onOpen(item)}
        className={cn(
          "block rounded-sm py-0.5",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground"
        )}
      >
        {unread && <span className="sr-only">Sin leer: </span>}
        <span
          className={cn(
            "block text-sm text-sidebar-foreground hover:underline",
            unread ? "font-semibold" : "font-normal"
          )}
        >
          {item.titulo}
        </span>
        {item.resumen && <span className="mt-0.5 line-clamp-2 block text-xs text-sidebar-muted">{item.resumen}</span>}
        <span className="mt-1 block text-[11px] text-sidebar-muted">
          <time dateTime={item.creada_en} title={formatExact(item.creada_en)}>
            {formatSince(item.creada_en)}
          </time>
          {item.fuente === "PQRSF" && " · PQRSF"}
        </span>
      </Link>
      {attachment && <AttachmentButton id={item.id} attachment={attachment} />}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item)}
        aria-label={`Eliminar el aviso «${item.titulo}»`}
        title="Eliminar"
        className={cn(headerIconButtonClass, "max-sm:size-11")}
      >
        <X className="size-4" />
      </button>
    </li>
  );
}

/**
 * The notice's file, outside the row's link so the two stay separate controls.
 * Downloaded through fetch, so a 404 (the notice left the bell) shows as a
 * toast instead of a page of raw JSON.
 */
function AttachmentButton({ id, attachment }: { id: string; attachment: NotificationAttachment }) {
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadAttachment(id, attachment);
    } catch (error) {
      toast.error("No se pudo descargar el adjunto.", { description: errorMessage(error) });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={download}
      disabled={downloading}
      aria-label={`Descargar el adjunto ${attachment.nombre}`}
      className={cn(
        "mt-1 flex max-w-full items-center gap-1.5 rounded-sm py-0.5 text-left text-xs text-sidebar-foreground",
        "hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground",
        "disabled:opacity-60 max-sm:min-h-11"
      )}
    >
      <Paperclip className="size-3.5 shrink-0 text-sidebar-muted" aria-hidden="true" />
      <span className="min-w-0 truncate">{attachment.nombre}</span>
      {attachment.tamano > 0 && (
        <span className="shrink-0 text-sidebar-muted">{formatBytes(attachment.tamano)}</span>
      )}
      <Download className="size-3.5 shrink-0 text-sidebar-muted" aria-hidden="true" />
    </button>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <Bell className="size-6 text-sidebar-muted" aria-hidden="true" />
      <p className="text-sm text-sidebar-foreground">No tienes avisos.</p>
      <p className="text-xs text-sidebar-muted">
        Aquí llegan los de tus módulos, como las novedades de tus casos de PQRSF o los planes de
        acción en los que te nombran responsable.
      </p>
    </div>
  );
}

/** Three rows the shape of a notice; still, like the rest of the workspace (MOTION 1). */
function LoadingRows() {
  return (
    <div role="status" className="divide-y divide-sidebar-border">
      <span className="sr-only">Cargando avisos</span>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden="true" className="space-y-2 px-3 py-3 pl-7">
          <div className="h-3 w-3/4 rounded-sm bg-sidebar-hover" />
          <div className="h-2.5 w-1/2 rounded-sm bg-sidebar-hover" />
        </div>
      ))}
    </div>
  );
}
