"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, LayoutGrid, Search } from "lucide-react";

import { useActiveArea } from "@/features/areas/hooks/use-areas";
import { useCatalog } from "@/features/pqrsf/hooks/use-pqrsf";
import { useSession } from "@/features/session/hooks/use-session";
import { useFormatPages } from "@/features/sig-formats/hooks/use-format-pages";
import { isPlatformAdmin } from "@/features/session/types/session.types";
import {
  MODULE_CATEGORIES,
  activeModuleId,
  moduleHref,
  visibleModules,
} from "@/shared/config/areas.config";
import { ScrollCue } from "@/shared/components/ui/scroll-cue";
import { useRailCollapsed } from "@/shared/hooks/use-rail-collapsed";
import { useFavorites } from "@/shared/hooks/use-favorites";
import { useScrollHints } from "@/shared/hooks/use-scroll-hints";
import { cn } from "@/shared/lib/utils";
import { useUiStore } from "@/shared/store/use-ui-store";
import SidebarFavorites from "./sidebar-favorites";
import SidebarModuleGroup from "./sidebar-module-group";
import { SidebarModuleSearch, SidebarSearchHit, searchModules } from "./sidebar-module-search";
import SidebarRow from "./sidebar-row";

export default function SidebarMenu() {
  const pathname = usePathname();
  const router = useRouter();
  const setMobileMenuOpen = useUiStore((state) => state.setMobileMenuOpen);
  const setSidebarCollapsed = useUiStore((state) => state.setSidebarCollapsed);
  const openModuleFromRail = useUiStore((state) => state.openModuleFromRail);
  const isSidebarCollapsed = useRailCollapsed();
  const { area: activeArea, areas, isPending } = useActiveArea();
  const { data: user } = useSession();
  const isAdmin = isPlatformAdmin(user?.role);
  const { attach, hints, style, scrollPage } = useScrollHints<HTMLElement>();
  const { favorites } = useFavorites();
  const navRef = useRef<HTMLElement | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // The query belongs to the area it was typed in: switching areas starts clean.
  const [search, setSearch] = useState({ areaSlug: "", text: "" });
  const query = search.areaSlug === activeArea?.slug ? search.text : "";
  const setQuery = (text: string) => setSearch({ areaSlug: activeArea?.slug ?? "", text });
  // The magnifier on the collapsed rail expands it; the field takes focus once it is there.
  const focusSearchOnExpand = useRef(false);
  useEffect(() => {
    if (!focusSearchOnExpand.current || isSidebarCollapsed) return;
    focusSearchOnExpand.current = false;
    searchRef.current?.focus();
  }, [isSidebarCollapsed]);

  // Formatos' pages are the formats the API lists; they join the menu and the search alike.
  const areaModules = useFormatPages(activeArea ? visibleModules(activeArea, isAdmin) : []);
  // PQRSF's manager pages are hits only for its managers, as in the menu itself.
  const { data: catalog } = useCatalog(
    false,
    areaModules.some((module) => module.subItems?.some((item) => item.managerOnly))
  );

  const closeDrawer = () => setMobileMenuOpen(false);
  // Opening a result clears the search: back in the menu, it is the whole menu again.
  const leaveSearch = () => {
    setQuery("");
    closeDrawer();
  };
  const favoritesSection = (
    <SidebarFavorites favorites={favorites} activeAreaSlug={activeArea?.slug} isCollapsed={isSidebarCollapsed} onNavigate={closeDrawer} />
  );

  // No area in the URL (the guide): the favorites, and where the modules will appear.
  if (!activeArea) {
    return (
      <div className="flex-1 space-y-2 px-3 py-2" aria-busy={isPending}>
        {favoritesSection}
        {isPending
          ? [0, 1, 2].map((row) => (
              <div key={row} className="h-9 animate-pulse rounded-md bg-sidebar-subtle" />
            ))
          : areas.length > 0 &&
            !isSidebarCollapsed && (
              <p className="flex gap-2 rounded-md border border-dashed border-sidebar-border px-2 py-3 text-[13px] leading-snug text-sidebar-muted">
                <ArrowUp className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Elige un área arriba y aquí aparecen sus módulos, agrupados por tipo de trabajo.
              </p>
            )}
      </div>
    );
  }

  // Only what the person's role grants (areaModules): a row they cannot open is not a row.
  // Any page under a module keeps its row selected, not only the module's own screen.
  const currentModuleId = activeModuleId(areaModules, pathname);

  // Pinned modules (Resumen 360) sit under the area overview, not in their category's group.
  const pinned = areaModules.filter((module) => module.pinned);
  const grouped = MODULE_CATEGORIES.map((category) => ({
    category,
    modules: areaModules.filter((module) => module.category === category && !module.pinned),
  })).filter((group) => group.modules.length > 0);

  const isSearching = query.trim() !== "" && !isSidebarCollapsed;
  const results = isSearching
    ? searchModules(areaModules, query, {
        pathname,
        currentModuleId,
        isManager: catalog?.is_manager === true,
      })
    : [];
  const hitCount = results.reduce((total, group) => total + group.hits.length, 0);

  const openFirstHit = () => {
    const first = results.flatMap((group) => group.hits).find((hit) => hit.available);
    if (!first) return;
    router.push(first.href);
    leaveSearch();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
    {/* Under the area card and outside the scrolling list, so it is in reach however long the menu is. */}
    <div className="shrink-0 px-3 pb-2">
      {isSidebarCollapsed ? (
        <button
          type="button"
          onClick={() => {
            focusSearchOnExpand.current = true;
            setSidebarCollapsed(false);
          }}
          title="Buscar módulo"
          aria-label={`Buscar en los módulos de ${activeArea.name}`}
          className={cn(
            "flex h-9 w-full items-center justify-center rounded-md text-sidebar-muted transition-colors duration-150",
            "hover:bg-sidebar-hover hover:text-sidebar-foreground",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground"
          )}
        >
          <Search className="size-4 text-sidebar-brand" aria-hidden="true" />
        </button>
      ) : (
        <SidebarModuleSearch
          ref={searchRef}
          value={query}
          areaName={activeArea.name}
          onChange={setQuery}
          onSubmit={openFirstHit}
          onFocusResults={() => navRef.current?.querySelector<HTMLElement>("a, button")?.focus()}
        />
      )}
      {/* Said once the typing settles into a result, not on every key. */}
      <p className="sr-only" aria-live="polite">
        {isSearching ? (hitCount === 0 ? "Sin resultados" : `${hitCount} ${hitCount === 1 ? "resultado" : "resultados"}`) : ""}
      </p>
    </div>
    {/* The list hides its scrollbar; the faded edge and the chevrons say there is more. Their
        own box starts under the search, so the upper chevron sits on the list, not on the field. */}
    <div className="relative flex min-h-0 flex-1 flex-col">
    <nav
      ref={(element) => {
        navRef.current = element;
        attach(element);
      }}
      style={style}
      aria-label={isSearching ? `Resultados en ${activeArea.name}` : `Módulos de ${activeArea.name}`}
      className="min-h-0 flex-1 space-y-4 overflow-y-auto no-scrollbar px-3 py-2"
    >
      {isSearching ? (
        hitCount === 0 ? (
          <div className="space-y-2 px-2 py-3 text-[13px] leading-snug text-sidebar-muted">
            <p>
              Ningún módulo de {activeArea.name} tiene «{query.trim()}» en el nombre.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchRef.current?.focus();
              }}
              className="rounded-sm font-medium text-sidebar-foreground underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground"
            >
              Ver todos los módulos
            </button>
          </div>
        ) : (
          results.map(({ category, hits }, index) => (
            <div key={category} className={cn("space-y-1", index > 0 && "border-t border-sidebar-border pt-3")}>
              <h2 className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-muted uppercase select-none">
                {category}
              </h2>
              <ul className="space-y-0.5">
                {hits.map((hit) => (
                  <li key={hit.key}>
                    <SidebarSearchHit hit={hit} onNavigate={leaveSearch} />
                  </li>
                ))}
              </ul>
            </div>
          ))
        )
      ) : (
      <>
      {/* The pinned modules lead, from any area; then the area overview, above its module groups. */}
      {favoritesSection}
      <ul className={cn("space-y-0.5", favorites.length > 0 && "border-t border-sidebar-border pt-3")}>
        <li>
          <SidebarRow
            href={activeArea.path}
            label="Resumen del área"
            icon={LayoutGrid}
            isActive={pathname === activeArea.path}
            isCollapsed={isSidebarCollapsed}
            onNavigate={closeDrawer}
          />
        </li>
        {pinned.map((module) => (
          <li key={module.id}>
            <SidebarRow
              href={moduleHref(module)}
              label={module.name}
              icon={module.icon}
              isActive={module.id === currentModuleId}
              isCollapsed={isSidebarCollapsed}
              available={module.available}
              onNavigate={closeDrawer}
            />
          </li>
        ))}
      </ul>

      {grouped.map(({ category, modules }) => (
          // A hairline above each group (from the area summary down): the groups read apart, also on
          // the collapsed rail, where their titles are not shown.
          <div key={category} className="space-y-1 border-t border-sidebar-border pt-3">
            {!isSidebarCollapsed && (
              <h2 className="px-2 text-[11px] font-semibold tracking-wider text-sidebar-muted uppercase select-none">
                {category}
              </h2>
            )}

            <ul className="space-y-0.5">
              {modules.map((module) => (
                <li key={module.id}>
                  {module.subItems && module.available && !isSidebarCollapsed ? (
                    <SidebarModuleGroup module={module} onNavigate={closeDrawer} />
                  ) : module.subItems && module.available && module.hasPage === false ? (
                    // Collapsed, a module with no screen of its own does not navigate: the rail
                    // expands and its pages open, as a click on its row would do expanded.
                    <button
                      type="button"
                      onClick={() => openModuleFromRail(module.id)}
                      title={module.name}
                      aria-label={`${module.name}: abrir sus páginas`}
                      className={cn(
                        "flex h-9 w-full items-center justify-center rounded-md text-sm font-medium transition-colors duration-150",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground",
                        module.id === currentModuleId
                          ? "bg-sidebar-current text-sidebar-current-foreground"
                          : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground"
                      )}
                    >
                      <module.icon
                        className={cn(
                          "size-4 shrink-0",
                          module.id === currentModuleId ? "text-sidebar-current-foreground" : "text-sidebar-brand"
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    <SidebarRow
                      href={moduleHref(module)}
                      label={module.name}
                      icon={module.icon}
                      isActive={module.id === currentModuleId}
                      isCollapsed={isSidebarCollapsed}
                      available={module.available}
                      onNavigate={closeDrawer}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </>
      )}
    </nav>
    <ScrollCue hints={hints} onScroll={scrollPage} tone="sidebar" />
    </div>
    </div>
  );
}
