import { ApiError } from "@/shared/lib/api-client";

/**
 * The lists a 422 `elige_lista` asks to choose from (API #169, #254). The API puts them in
 * `price_lists`, next to `detail`; null for any other error.
 */
export function listsToChoose(failure: unknown): string[] | null {
  if (!(failure instanceof ApiError) || failure.status !== 422) return null;
  const body = failure.body as Record<string, unknown> | null;
  if (!body || body.code !== "elige_lista" || !Array.isArray(body.price_lists)) return null;
  const lists = body.price_lists.filter((list): list is string => typeof list === "string");
  return lists.length > 0 ? lists : null;
}
