/**
 * The notifications service of the API (#193): one feed per bell, read and
 * dismiss actions, and a live socket shared by both bells.
 */

/** Which bell a notice belongs to: the workspace's (modules) or the general view's (Strapi). */
export type NotificationScope = "workspace" | "general";

export type NotificationSource = "NOTICIA" | "EVENTO" | "CERTIFICADO" | "PQRSF" | "PLATAFORMA";

export interface NotificationItem {
  id: string;
  titulo: string;
  resumen: string | null;
  /** The UI route it opens; a module's notice already carries the person's area. */
  href: string;
  fuente: NotificationSource;
  /** The catalog's notice type, e.g. `costos.alza-aprobada`; null for PQRSF and Strapi. */
  tipo: string | null;
  /** Values the module attaches; not shown yet. */
  datos: Record<string, unknown> | null;
  leida: boolean;
  /** ISO 8601. */
  creada_en: string;
}

export interface NotificationFeed {
  items: NotificationItem[];
  total: number;
  page: number;
  pageSize: number;
  /** Unread in this bell. */
  no_leidas: number;
}

export interface UnreadCount {
  no_leidas: number;
}

/** What the socket sends (`WS /notifications/live`). */
export type LiveServerMessage =
  | {
      type: "hello";
      no_leidas: Record<NotificationScope, number>;
      /** Seconds between pings. */
      ping_every: number;
    }
  | { type: "notification.created"; notification: NotificationItem }
  /** Read in another tab. A null id is every one of the scope; a null scope is both bells. */
  | { type: "notification.read"; id: string | null; ambito: NotificationScope | null }
  /** Dismissed in another tab. A null id is every read one of the scope. */
  | { type: "notification.dismissed"; id: string | null; ambito: NotificationScope | null }
  | { type: "sync.required" }
  | { type: "pong" };

/**
 * `connecting` is the first attempt and `reconnecting` every one after a drop.
 * `fallback` (4429, 4503), `forbidden` (4403) and `unauthenticated` (4401
 * twice) stop trying: the count is polled instead.
 */
export type LiveStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  | "fallback"
  | "forbidden"
  | "unauthenticated";
