"use client";

import { createContext, useContext } from "react";

import { useNotificationsLive } from "../hooks/use-notifications-live";
import type { LiveStatus } from "../types/notification.types";

const LiveStatusContext = createContext<LiveStatus>("connecting");

/**
 * Opens the tab's notifications socket once, above both shells, so moving
 * between the general view and the workspace keeps the same connection.
 */
export default function NotificationsLiveProvider({ children }: { children: React.ReactNode }) {
  const status = useNotificationsLive();
  return <LiveStatusContext.Provider value={status}>{children}</LiveStatusContext.Provider>;
}

/** Whether the socket keeps the bells current; anything but `live` means they poll. */
export function useNotificationsLiveStatus(): LiveStatus {
  return useContext(LiveStatusContext);
}
