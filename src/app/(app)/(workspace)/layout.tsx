import type { Metadata } from "next";
import { Toaster } from "sonner";

import { requireUser } from "@/intranet/lib/auth";
import AppLayoutFrame from "@/shared/components/layout/app-layout-frame";
import { DATTA_GO } from "@/shared/config/datta-go";

/**
 * The workspace is DATTA GO, not PIPOL: the browser tab says so (title and
 * icon) on every page under it. Pages without their own title, like every
 * area screen, show the bare name.
 *
 * `absolute`, not `default`: the root layout's template (`%s · PIPOL`)
 * applies to this layout's own title too, so a `default` here rendered as
 * «DATTA GO · PIPOL» in the areas.
 */
export const metadata: Metadata = {
  title: { absolute: DATTA_GO.name, template: `%s · ${DATTA_GO.name}` },
  applicationName: DATTA_GO.name,
  icons: { icon: { url: DATTA_GO.icon, type: "image/svg+xml" } },
};

/**
 * The workspace: one area at a time, with its modules in the sidebar. See
 * docs/DESIGN.md §5.3. Like the general view, it needs a session before
 * anything renders; each area then checks its own access in its layout.
 */
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <>
      <AppLayoutFrame>{children}</AppLayoutFrame>
      <Toaster position="bottom-right" closeButton />
    </>
  );
}
