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
  /** Values the module attaches. Only `adjunto` is shown, read through `attachmentOf`. */
  datos: Record<string, unknown> | null;
  leida: boolean;
  /** ISO 8601. */
  creada_en: string;
}

/** `datos.adjunto` (API #198): a file that comes with the notice, downloaded on its own. */
export interface NotificationAttachment {
  nombre: string;
  /** Content type. */
  tipo: string;
  /** Bytes. */
  tamano: number;
}

/** The notice's attachment, if `datos` carries a well-formed one. */
export function attachmentOf(item: NotificationItem): NotificationAttachment | null {
  const value = item.datos?.adjunto;
  if (typeof value !== "object" || value === null) return null;
  const { nombre, tipo, tamano } = value as Record<string, unknown>;
  if (typeof nombre !== "string" || !nombre) return null;
  return {
    nombre,
    tipo: typeof tipo === "string" ? tipo : "",
    tamano: typeof tamano === "number" ? tamano : 0,
  };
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

/** `POST /notifications/test` (temporary, TI only). */
export interface TestNoticeResult {
  id: string;
  /** The area's slug. */
  area: string;
  /** People it reached, the sender included when they asked for it. */
  destinatarios: number;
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
  /**
   * Dismissed in another tab. A null id is every read one of the scope, or with
   * `todas` every one, unread included (the bell was emptied).
   */
  | { type: "notification.dismissed"; id: string | null; ambito: NotificationScope | null; todas?: boolean }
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
