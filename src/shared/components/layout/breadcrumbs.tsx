"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAreas } from "@/features/areas/hooks/use-areas";
import type { Area } from "@/features/areas/types/area.types";
import { findModuleByPath } from "@/shared/config/areas.config";
import { DATTA_GO } from "@/shared/config/datta-go";
import { WORKSPACE_PATH } from "@/shared/config/general.config";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbStore } from "@/shared/store/use-breadcrumb-store";

import FavoriteToggle from "./favorite-toggle";

/** The name of a page under a module, as the sidebar shows it. */
function findModulePageByPath(href: string): string | undefined {
  const [, areaSlug, segment] = href.split("/");
  if (!areaSlug || !segment) return undefined;
  return findModuleByPath(`/${areaSlug}/${segment}`)?.subItems?.find(
    (item) => item.path === href
  )?.name;
}

/** Turns an unmatched URL segment into something a person can read. */
function segmentToLabel(segment: string): string {
  const decoded = decodeURIComponent(segment).replace(/[-_]/g, " ");
  return decoded.charAt(0).toUpperCase() + decoded.slice(1);
}

function labelForHref(
  href: string,
  segment: string,
  areas: Area[],
  registered: Record<string, string>
): string {
  if (href === WORKSPACE_PATH) return "Espacio de trabajo";
  const area = areas.find((candidate) => candidate.path === href);
  if (area) return area.name;

  return (
    registered[href] ??
    findModuleByPath(href)?.name ??
    findModulePageByPath(href) ??
    segmentToLabel(segment)
  );
}

/**
 * Trail for the current route. Area routes lead with their area; the
 * platform-wide utilities stand on their own, so there is no artificial
 * "home" crumb above either of them.
 *
 * Coloured with the sidebar tokens, not the canvas ones, because the header
 * carries the sidebar surface. Dropping this on a light surface would leave
 * it unreadable.
 */
export default function Breadcrumbs() {
  const pathname = usePathname();
  const { data: areas = [] } = useAreas();
  const registered = useBreadcrumbStore((state) => state.labels);
  const segments = pathname.split("/").filter(Boolean);

  // On a phone an area's trail keeps only the module and the page ("Cotizador > Sodexo SAS"):
  // the area is already the badge that opens the drawer, and the full trail does not fit.
  const inArea = segments.length >= 2 && areas.some((area) => area.path === `/${segments[0]}`);

  const crumbs = segments.map((segment, index) => {
    const href = "/" + segments.slice(0, index + 1).join("/");
    const isLast = index === segments.length - 1;
    return {
      href,
      label: labelForHref(href, segment, areas, registered),
      isLast,
      // A module without a screen of its own has nothing to link to.
      hasPage: findModuleByPath(href)?.hasPage !== false,
      phone: !inArea || index === 1 || isLast,
      leadsOnPhone: inArea && index === 1,
    };
  });

  return (
    <nav aria-label="Ruta de navegación" className="flex min-w-0 flex-1 items-center gap-1.5">
      <ol className="flex min-w-0 items-center gap-2 overflow-hidden">
        {/* The workspace is DATTA GO: its logo opens every trail and links
            to the workspace's own start (`/workspace`), not to the intranet,
            which the sidebar footer already offers. White on the sidebar
            surface the header carries, in both themes. */}
        <li className={cn("flex shrink-0 items-center", inArea && "max-md:hidden")}>
          <Link
            href={WORKSPACE_PATH}
            aria-label={`${DATTA_GO.name}, espacio de trabajo`}
            className="flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground"
          >
            {/* An SVG, so `unoptimized`: there is no srcset to build. The
                link carries the label, so the image is decorative. */}
            <Image
              src={DATTA_GO.logo.onDark}
              alt=""
              width={Math.round(20 * DATTA_GO.logo.ratio)}
              height={20}
              unoptimized
              priority
              className="h-5 w-auto"
            />
          </Link>
        </li>

        {crumbs.map((crumb) => (
          <li key={crumb.href} className={cn("flex min-w-0 items-center gap-2", !crumb.phone && "max-md:hidden")}>
            {/* A thin slash, not a chevron: next to the DATTA GO logo the
                arrow read as part of a second mark. */}
            <span
              className={cn("shrink-0 text-base text-sidebar-muted select-none", crumb.leadsOnPhone && "max-md:hidden")}
              aria-hidden="true"
            >
              /
            </span>

            {crumb.isLast ? (
              <span
                aria-current="page"
                className="truncate text-base font-semibold text-sidebar-foreground"
              >
                {crumb.label}
              </span>
            ) : !crumb.hasPage ? (
              <span className="truncate text-base font-medium text-sidebar-muted">
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className={cn(
                  "truncate rounded-sm text-base font-medium text-sidebar-muted",
                  "transition-colors duration-150 hover:text-sidebar-foreground",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground"
                )}
              >
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {/* Right after the trail, by the module's name: pin it to «Favoritos». */}
      <FavoriteToggle />
    </nav>
  );
}
