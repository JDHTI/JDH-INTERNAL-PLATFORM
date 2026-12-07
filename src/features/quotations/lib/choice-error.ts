import { ApiError } from "@/shared/lib/api-client";

/**
 * The options a 422 asks to choose from (API #169): `elige_sucursal` with `branches`, or
 * `elige_lista` with `price_lists`. The API puts them next to `detail`; null for any other error.
 */
export function choiceFrom(failure: unknown, code: "elige_sucursal" | "elige_lista"): string[] | null {
  if (!(failure instanceof ApiError) || failure.status !== 422) return null;
  const body = failure.body as Record<string, unknown> | null;
  if (!body || body.code !== code) return null;
  const options = body[code === "elige_sucursal" ? "branches" : "price_lists"];
  return Array.isArray(options) ? options.filter((option): option is string => typeof option === "string") : null;
}
