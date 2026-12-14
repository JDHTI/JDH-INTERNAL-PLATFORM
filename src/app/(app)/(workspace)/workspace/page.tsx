import type { Metadata } from "next";
import { redirect } from "next/navigation";

import WorkspaceUnavailable from "@/features/areas/components/workspace-unavailable";
import { resolveDefaultArea } from "@/features/areas/server/default-area";
import { requireUser } from "@/intranet/lib/auth";
import { ACCESS_DENIED_PARAM } from "@/shared/config/general.config";

export const metadata: Metadata = { title: "Espacio de trabajo" };

/**
 * The way into DATTA GO: every link from the intranet points here, and the
 * server sends the person on to their default area (see `pickDefaultArea`).
 * A guard that turned someone away from an area (`?sin-acceso=area`) lands
 * here too, and the notice travels on to the default area's overview.
 *
 * The page only renders when there is nowhere to send the person.
 */
export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const result = await resolveDefaultArea(user.defaultAreaId);

  if (result.kind === "area") {
    const denied = params[ACCESS_DENIED_PARAM] === "area";
    redirect(`/${result.area.slug}${denied ? `?${ACCESS_DENIED_PARAM}=area` : ""}`);
  }
  if (result.kind === "error" && result.status === 401) redirect("/login");

  return <WorkspaceUnavailable reason={result.kind} />;
}
