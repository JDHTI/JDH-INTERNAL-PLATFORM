import "server-only";

import { backendFetch } from "@/intranet/lib/api/backend-fetch";

import type { AreaDto } from "../types/area.types";

export type DefaultArea =
  | { kind: "area"; area: AreaDto }
  /** The person takes part in no area. */
  | { kind: "none" }
  /** `GET /areas` failed: the caller shows the error, never a redirect. */
  | { kind: "error"; status: number | null };

/**
 * The area DATTA GO opens on, out of the ones `GET /areas` returns (already
 * filtered by access, in `sort_order`):
 *
 * 1. The default area an admin set (`users.area_id`), if the person can still
 *    open it. The column does not grant access, so it can point at an area the
 *    person left.
 * 2. Otherwise the first area the person belongs to or answers for. For most
 *    people that is their only area.
 * 3. Otherwise the first area: admins and moderators see every area without
 *    belonging to any.
 */
export function pickDefaultArea(areas: AreaDto[], defaultAreaId: string | null): AreaDto | null {
  return (
    areas.find((area) => area.id === defaultAreaId) ??
    areas.find((area) => area.my_role !== null || area.is_responsible) ??
    areas[0] ??
    null
  );
}

export async function resolveDefaultArea(defaultAreaId: string | null): Promise<DefaultArea> {
  const response = await backendFetch("/areas").catch(() => null);
  if (!response?.ok) return { kind: "error", status: response?.status ?? null };

  const areas = (await response.json().catch(() => null)) as AreaDto[] | null;
  if (!areas) return { kind: "error", status: response.status };

  const area = pickDefaultArea(areas, defaultAreaId);
  return area ? { kind: "area", area } : { kind: "none" };
}
