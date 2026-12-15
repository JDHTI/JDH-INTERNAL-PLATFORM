import type { QueryClient } from "@tanstack/react-query";

import { notificacionesKeys } from "@/intranet/modules/notificaciones/hooks/use-notificaciones";

import type {
  NotificationFeed,
  NotificationItem,
  NotificationScope,
  UnreadCount,
} from "../types/notification.types";

export const SCOPES: readonly NotificationScope[] = ["workspace", "general"];

export const notificationKeys = {
  all: ["notifications"] as const,
  scope: (scope: NotificationScope) => [...notificationKeys.all, scope] as const,
  feed: (scope: NotificationScope) => [...notificationKeys.scope(scope), "feed"] as const,
  count: (scope: NotificationScope) => [...notificationKeys.scope(scope), "count"] as const,
};

/*
 * Every change below is applied twice: once by this tab when it acts, and
 * again when the socket echoes it. So each one is idempotent: the count moves
 * only when the cached notice actually changes state, and a notice this tab
 * has not loaded makes it ask the API instead of guessing.
 */

function scopesOf(scope: NotificationScope | null): readonly NotificationScope[] {
  return scope ? [scope] : SCOPES;
}

function bumpCount(queryClient: QueryClient, scope: NotificationScope, delta: number) {
  queryClient.setQueryData<UnreadCount>(notificationKeys.count(scope), (count) =>
    count ? { no_leidas: Math.max(0, count.no_leidas + delta) } : count
  );
}

function setFeed(
  queryClient: QueryClient,
  scope: NotificationScope,
  update: (feed: NotificationFeed) => NotificationFeed
) {
  queryClient.setQueryData<NotificationFeed>(notificationKeys.feed(scope), (feed) =>
    feed ? update(feed) : feed
  );
  // A read already in flight left the server before this change and would
  // land after it and undo it; asking again starts one that includes it.
  if (queryClient.isFetching({ queryKey: notificationKeys.feed(scope) }) > 0) {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.feed(scope) });
  }
}

function findCached(queryClient: QueryClient, id: string) {
  for (const scope of SCOPES) {
    const item = queryClient
      .getQueryData<NotificationFeed>(notificationKeys.feed(scope))
      ?.items.find((cached) => cached.id === id);
    if (item) return { scope, item };
  }
  return null;
}

/**
 * The general view's bell reads its own feed through the intranet's route
 * handler. It is not rewired here; it only asks again when something changed.
 */
export function refreshGeneralBell(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: notificacionesKeys.all });
}

export function refetchEverything(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  refreshGeneralBell(queryClient);
}

export function applyCreated(queryClient: QueryClient, scope: NotificationScope, item: NotificationItem) {
  refreshGeneralBell(queryClient);
  const feed = queryClient.getQueryData<NotificationFeed>(notificationKeys.feed(scope));
  if (feed?.items.some((cached) => cached.id === item.id)) return;
  setFeed(queryClient, scope, (current) => ({
    ...current,
    items: [item, ...current.items],
    total: current.total + 1,
  }));
  if (!item.leida) bumpCount(queryClient, scope, 1);
}

export function applyRead(queryClient: QueryClient, id: string | null, scope: NotificationScope | null) {
  refreshGeneralBell(queryClient);
  if (id === null) {
    for (const each of scopesOf(scope)) {
      setFeed(queryClient, each, (feed) => ({
        ...feed,
        items: feed.items.map((item) => (item.leida ? item : { ...item, leida: true })),
      }));
      queryClient.setQueryData<UnreadCount>(notificationKeys.count(each), { no_leidas: 0 });
    }
    return;
  }

  const cached = findCached(queryClient, id);
  if (!cached) {
    for (const each of scopesOf(scope)) {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.count(each) });
    }
    return;
  }
  if (cached.item.leida) return;
  setFeed(queryClient, cached.scope, (feed) => ({
    ...feed,
    items: feed.items.map((item) => (item.id === id ? { ...item, leida: true } : item)),
  }));
  bumpCount(queryClient, cached.scope, -1);
}

/** Ids this tab took out itself, so their echo from the socket is not mistaken for news. */
const dismissedHere = new Set<string>();

export function applyDismissed(
  queryClient: QueryClient,
  id: string | null,
  scope: NotificationScope | null,
  { byThisTab = false, all = false }: { byThisTab?: boolean; all?: boolean } = {}
) {
  if (id !== null && byThisTab) dismissedHere.add(id);
  refreshGeneralBell(queryClient);
  if (id === null && all) {
    // The bell was emptied, unread included.
    for (const each of scopesOf(scope)) {
      setFeed(queryClient, each, (feed) => ({ ...feed, items: [], total: 0, no_leidas: 0 }));
      queryClient.setQueryData<UnreadCount>(notificationKeys.count(each), { no_leidas: 0 });
    }
    return;
  }
  if (id === null) {
    // Only the read ones go, so the unread count stays as it is.
    for (const each of scopesOf(scope)) {
      setFeed(queryClient, each, (feed) => {
        const items = feed.items.filter((item) => !item.leida);
        return { ...feed, items, total: Math.max(0, feed.total - (feed.items.length - items.length)) };
      });
    }
    return;
  }

  const cached = findCached(queryClient, id);
  if (!cached) {
    // This tab's own dismissal coming back: already applied.
    if (dismissedHere.delete(id)) return;
    // Beyond the loaded page: the total and maybe the count changed.
    for (const each of scopesOf(scope)) {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.scope(each) });
    }
    return;
  }
  setFeed(queryClient, cached.scope, (feed) => ({
    ...feed,
    items: feed.items.filter((item) => item.id !== id),
    total: Math.max(0, feed.total - 1),
  }));
  if (!cached.item.leida) bumpCount(queryClient, cached.scope, -1);
}
