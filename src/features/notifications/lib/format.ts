const exact = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

/** "ahora", "hace 5 min", "hace 2 h", "hace 3 d"; past a month, the date. */
export function formatSince(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "ahora";
  if (seconds < 3600) return `hace ${Math.floor(seconds / 60)} min`;
  if (seconds < 86_400) return `hace ${Math.floor(seconds / 3600)} h`;
  if (seconds < 30 * 86_400) return `hace ${Math.floor(seconds / 86_400)} d`;
  return exact.format(new Date(iso));
}

/** The full date and time, for the tooltip and screen readers. */
export function formatExact(iso: string): string {
  return exact.format(new Date(iso));
}

/** The chip has room for two digits. */
export function formatCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}
