"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/api-client";

import { useNotificationsLiveStatus } from "../components/notifications-live-provider";
import { applyDismissed, applyRead, notificationKeys } from "../lib/cache";
import {
  dismiss,
  dismissAll,
  dismissRead,
  getNotifications,
  getUnreadCount,
  markAllRead,
  markRead,
} from "../services/notifications.service";
import type { NotificationScope, UnreadCount } from "../types/notification.types";

/** The bell shows this many; the rest stay in the API until the newer ones are dismissed. */
export const FEED_PAGE_SIZE = 20;
/** While the socket is down the count is asked for this often. */
export const FALLBACK_POLL_MS = 120_000;

/** The bell's latest notices. Loaded when the panel first opens; the socket keeps it current. */
export function useNotificationFeed(scope: NotificationScope, enabled: boolean) {
  const queryClient = useQueryClient();
  const live = useNotificationsLiveStatus() === "live";
  return useQuery({
    queryKey: notificationKeys.feed(scope),
    queryFn: async () => {
      const feed = await getNotifications(scope, { pageSize: FEED_PAGE_SIZE });
      queryClient.setQueryData<UnreadCount>(notificationKeys.count(scope), { no_leidas: feed.no_leidas });
      return feed;
    },
    enabled,
    // Without the socket nothing pushes changes, so opening the panel asks again.
    staleTime: live ? Infinity : 0,
  });
}

/** The chip's number. The socket sets it; without the socket it is polled. */
export function useUnreadCount(scope: NotificationScope) {
  const live = useNotificationsLiveStatus() === "live";
  return useQuery({
    queryKey: notificationKeys.count(scope),
    queryFn: () => getUnreadCount(scope),
    staleTime: live ? Infinity : FALLBACK_POLL_MS,
    refetchInterval: live ? false : FALLBACK_POLL_MS,
  });
}

/**
 * Each action changes the cache before the API answers, so the bell reacts at
 * once; if the API refuses, the bell reloads from it and says what failed.
 */
function useBellMutation<TInput>(
  scope: NotificationScope,
  mutationFn: (input: TInput) => Promise<void>,
  apply: (input: TInput) => void,
  failure: string
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: apply,
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.scope(scope) });
      toast.error(failure, { description: errorMessage(error) });
    },
  });
}

export function useMarkRead(scope: NotificationScope) {
  const queryClient = useQueryClient();
  return useBellMutation<string>(
    scope,
    markRead,
    (id) => applyRead(queryClient, id, scope),
    "No se pudo marcar el aviso como leído."
  );
}

export function useMarkAllRead(scope: NotificationScope) {
  const queryClient = useQueryClient();
  return useBellMutation<void>(
    scope,
    () => markAllRead(scope),
    () => applyRead(queryClient, null, scope),
    "No se pudieron marcar los avisos como leídos."
  );
}

export function useDismiss(scope: NotificationScope) {
  const queryClient = useQueryClient();
  return useBellMutation<string>(
    scope,
    dismiss,
    (id) => applyDismissed(queryClient, id, scope, { byThisTab: true }),
    "No se pudo eliminar el aviso."
  );
}

export function useDismissAll(scope: NotificationScope) {
  const queryClient = useQueryClient();
  return useBellMutation<void>(
    scope,
    () => dismissAll(scope),
    () => applyDismissed(queryClient, null, scope, { all: true }),
    "No se pudo vaciar la bandeja."
  );
}

export function useDismissRead(scope: NotificationScope) {
  const queryClient = useQueryClient();
  return useBellMutation<void>(
    scope,
    () => dismissRead(scope),
    () => applyDismissed(queryClient, null, scope),
    "No se pudieron eliminar los avisos leídos."
  );
}
