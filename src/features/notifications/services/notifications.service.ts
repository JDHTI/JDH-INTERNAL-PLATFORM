import { API_URL, apiDownload, apiFetch } from "@/shared/lib/api-client";

import type {
  NotificationAttachment,
  NotificationFeed,
  NotificationScope,
  NotificationSource,
  TestNoticeResult,
  UnreadCount,
} from "../types/notification.types";

const BASE = "/notifications";

export function getNotifications(
  scope: NotificationScope,
  { page = 1, pageSize = 20, unreadOnly = false }: { page?: number; pageSize?: number; unreadOnly?: boolean } = {}
): Promise<NotificationFeed> {
  return apiFetch<NotificationFeed>(BASE, {
    query: { page, pageSize, soloNoLeidas: unreadOnly, ambito: scope },
  });
}

export function getUnreadCount(scope: NotificationScope): Promise<UnreadCount> {
  return apiFetch<UnreadCount>(`${BASE}/count`, { query: { ambito: scope } });
}

export function markRead(id: string): Promise<void> {
  return apiFetch<void>(`${BASE}/${encodeURIComponent(id)}/read`, { method: "PATCH" });
}

export function markAllRead(scope: NotificationScope): Promise<void> {
  return apiFetch<void>(`${BASE}/read`, { method: "PATCH", query: { ambito: scope } });
}

/** Takes it out of the bell for good. */
export function dismiss(id: string): Promise<void> {
  return apiFetch<void>(`${BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Takes every read one of the bell out for good. */
export function dismissRead(scope: NotificationScope): Promise<void> {
  return apiFetch<void>(BASE, { method: "DELETE", query: { ambito: scope } });
}

/** Empties the bell for good, unread included. */
export function dismissAll(scope: NotificationScope): Promise<void> {
  return apiFetch<void>(BASE, { method: "DELETE", query: { ambito: scope, todas: true } });
}

/** 404 when the notice left the person's bell or has no attachment. */
export function downloadAttachment(id: string, attachment: NotificationAttachment): Promise<void> {
  return apiDownload(`${BASE}/${encodeURIComponent(id)}/attachment`, { fallbackName: attachment.nombre });
}

export interface TestNoticeInput {
  /** The area's slug. */
  area: string;
  titulo: string;
  mensaje: string;
  incluirme: boolean;
  adjunto: File | null;
}

/**
 * TEMPORARY (API #198): a test notice to every active person of an area. 403
 * for anyone but a platform admin; 404 for an unknown area; 422 with a Spanish
 * detail for a missing field, an area with nobody active or a refused file.
 */
export function sendTestNotice(input: TestNoticeInput): Promise<TestNoticeResult> {
  const form = new FormData();
  form.append("area", input.area);
  form.append("titulo", input.titulo);
  form.append("mensaje", input.mensaje);
  form.append("incluirme", String(input.incluirme));
  if (input.adjunto) form.append("adjunto", input.adjunto);
  return apiFetch<TestNoticeResult>(`${BASE}/test`, { method: "POST", body: form });
}

/** One HTTP call renews the session cookies before the socket tries again after a 4401. */
export function renewSession(): Promise<unknown> {
  return apiFetch<unknown>("/users/me");
}

/** Same host as the REST API; the session cookies travel with the upgrade. */
export function liveUrl(): string {
  return `${API_URL.replace(/^http/, "ws")}${BASE}/live`;
}

/** Module notices go to the workspace bell; Strapi's to the general view's. */
export function scopeOf(source: NotificationSource): NotificationScope {
  return source === "PLATAFORMA" || source === "PQRSF" ? "workspace" : "general";
}
