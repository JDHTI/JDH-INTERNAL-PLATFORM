"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ApiError } from "@/shared/lib/api-client";

import {
  SCOPES,
  applyCreated,
  applyDismissed,
  applyRead,
  notificationKeys,
  refetchEverything,
  refreshGeneralBell,
} from "../lib/cache";
import { liveUrl, markRead, renewSession, scopeOf } from "../services/notifications.service";
import type { LiveServerMessage, LiveStatus, NotificationItem, UnreadCount } from "../types/notification.types";

/** Until the hello says otherwise; the API sends 25 today. */
const DEFAULT_PING_SECONDS = 25;
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_CAP_MS = 30_000;

/** Retrying gets the same answer: the bells poll the count instead. */
const STOP_CLOSES: Record<number, LiveStatus> = {
  4403: "forbidden",
  4429: "fallback",
  4503: "fallback",
};

/**
 * Exponential wait with jitter: after a deploy every tab reconnects at once
 * and the server takes handshakes a few at a time, so the waits must spread.
 * Half of it fixed, half random: 0.5–1 s, 1–2 s, … up to 15–30 s.
 */
function backoff(attempt: number): number {
  const cap = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt);
  return cap / 2 + Math.random() * (cap / 2);
}

/**
 * The tab's one notifications socket, shared by both bells: it keeps the
 * cached feeds and counts current and toasts new notices while the tab is
 * visible. Mount it once, above both shells.
 */
export function useNotificationsLive(): LiveStatus {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [status, setStatus] = useState<LiveStatus>("connecting");
  // A toast's action navigates with the router of the moment; the socket must not restart for it.
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    let disposed = false;
    let attempt = 0;
    let renewedSession = false;
    let socket: WebSocket | null = null;
    let pingTimer: ReturnType<typeof setInterval> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const open = (item: NotificationItem) => {
      if (!item.leida) {
        applyRead(queryClient, item.id, scopeOf(item.fuente));
        void markRead(item.id).catch(() => refetchEverything(queryClient));
      }
      routerRef.current.push(item.href);
    };

    const announce = (item: NotificationItem) => {
      if (document.visibilityState !== "visible") return;
      toast(item.titulo, {
        description: item.resumen ?? undefined,
        action: { label: "Abrir", onClick: () => open(item) },
      });
    };

    const handle = (message: LiveServerMessage) => {
      switch (message.type) {
        case "hello":
          attempt = 0;
          renewedSession = false;
          setStatus("live");
          clearInterval(pingTimer);
          pingTimer = setInterval(() => {
            if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "ping" }));
          }, (message.ping_every || DEFAULT_PING_SECONDS) * 1000);
          for (const scope of SCOPES) {
            queryClient.setQueryData<UnreadCount>(notificationKeys.count(scope), {
              no_leidas: message.no_leidas[scope] ?? 0,
            });
          }
          // Whatever happened while the socket was down is only in a fresh read.
          for (const scope of SCOPES) {
            void queryClient.invalidateQueries({ queryKey: notificationKeys.feed(scope) });
          }
          refreshGeneralBell(queryClient);
          return;
        case "notification.created":
          applyCreated(queryClient, scopeOf(message.notification.fuente), message.notification);
          announce(message.notification);
          return;
        case "notification.read":
          applyRead(queryClient, message.id, message.ambito);
          return;
        case "notification.dismissed":
          applyDismissed(queryClient, message.id, message.ambito, { all: message.todas === true });
          return;
        case "sync.required":
          refetchEverything(queryClient);
          return;
        case "pong":
          return;
      }
    };

    const retryLater = () => {
      setStatus("reconnecting");
      retryTimer = setTimeout(connect, backoff(attempt));
      attempt += 1;
    };

    const onUnauthenticated = async () => {
      if (renewedSession) {
        setStatus("unauthenticated");
        return;
      }
      renewedSession = true;
      try {
        await renewSession();
      } catch (error) {
        if (disposed) return;
        // Still no session: a second socket would get the same 4401.
        if (error instanceof ApiError && error.status === 401) {
          setStatus("unauthenticated");
          return;
        }
        retryLater();
        return;
      }
      if (!disposed) connect();
    };

    function connect() {
      const current = new WebSocket(liveUrl());
      socket = current;

      current.onmessage = (event) => {
        let message: LiveServerMessage;
        try {
          message = JSON.parse(String(event.data)) as LiveServerMessage;
        } catch {
          return;
        }
        handle(message);
      };

      current.onclose = (event) => {
        clearInterval(pingTimer);
        if (socket === current) socket = null;
        if (disposed) return;

        const stop = STOP_CLOSES[event.code];
        if (stop) {
          setStatus(stop);
          return;
        }
        if (event.code === 4401) {
          void onUnauthenticated();
          return;
        }
        // 4408 (idle), a deploy, a dropped network: try again, spread out.
        retryLater();
      };
    }

    connect();

    return () => {
      disposed = true;
      clearInterval(pingTimer);
      clearTimeout(retryTimer);
      socket?.close(1000);
      socket = null;
    };
  }, [queryClient]);

  return status;
}
