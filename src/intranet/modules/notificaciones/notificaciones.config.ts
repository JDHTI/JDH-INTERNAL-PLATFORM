/** Route handlers same-origin (`src/app/api/notificaciones`), que llaman al API con las cookies de sesión. */
export const NOTIFICACIONES_ENDPOINT = "/api/notificaciones"

/**
 * Avisos en el navegador (Web Push). Apagados aunque la campana esté encendida:
 * no hay service worker (`public/sw.js`) ni route handlers `/api/notificaciones/push`
 * todavía, así que activarlos fallaría sin decir nada.
 */
export const PUSH_ENABLED = false

export const PAGE_SIZE = 10

/**
 * Cadencia del sondeo de la campana. Un valor único (no 5s/30s como
 * `use-sync-status.ts`): todo el tráfico de esta app sale de un único
 * proceso servidor hacia la API (`backendFetch` es `server-only`), así que
 * un sondeo agresivo puede agotar el tier de rate-limiting compartido por
 * IP — ver `SessionThrottlerGuard` en INTRANET-JDH-API antes de bajar esto.
 */
export const POLL_INTERVAL_MS = 60_000
