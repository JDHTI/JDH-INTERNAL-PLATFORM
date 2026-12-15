"use client";

import { forwardRef } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  MODULE_CATEGORIES,
  moduleHref,
  type ModuleCategory,
  type ModuleItem,
} from "@/shared/config/areas.config";
import { cn, foldText } from "@/shared/lib/utils";
import SidebarRow from "./sidebar-row";

export interface ModuleHit {
  key: string;
  href: string;
  label: string;
  /** The module a page belongs to, for a hit on one of its pages. */
  parent?: string;
  icon: LucideIcon;
  available: boolean;
  isActive: boolean;
}

/**
 * The area's modules and pages whose name contains the query, grouped as the menu
 * groups them. A module that matches by name is one hit; its pages are hits of
 * their own only when they match too, so «Maestros» is one row and «clientes»
 * goes straight to the page.
 */
export function searchModules(
  modules: ModuleItem[],
  query: string,
  context: { pathname: string; currentModuleId: string | null; isManager: boolean }
): { category: ModuleCategory; hits: ModuleHit[] }[] {
  const needle = foldText(query);
  return MODULE_CATEGORIES.map((category) => ({
    category,
    hits: modules
      .filter((module) => module.category === category)
      .flatMap((module): ModuleHit[] => {
        const hits: ModuleHit[] = [];
        if (foldText(module.name).includes(needle)) {
          hits.push({
            key: module.id,
            href: moduleHref(module),
            label: module.name,
            icon: module.icon,
            available: module.available,
            isActive: module.id === context.currentModuleId,
          });
        }
        if (!module.available) return hits;
        for (const item of module.subItems ?? []) {
          if (item.managerOnly && !context.isManager) continue;
          if (!foldText(item.name).includes(needle)) continue;
          hits.push({
            key: item.id,
            href: item.path,
            label: item.name,
            parent: module.name,
            icon: item.icon,
            available: true,
            isActive: context.pathname === item.path,
          });
        }
        return hits;
      }),
  })).filter((group) => group.hits.length > 0);
}

interface SidebarModuleSearchProps {
  value: string;
  areaName: string;
  onChange: (value: string) => void;
  /** Enter: open the first result. */
  onSubmit: () => void;
  /** Arrow down: move into the results. */
  onFocusResults: () => void;
}

/**
 * The filter above the area's menu. It sits outside the scrolling list, so it
 * stays in reach however long the area's menu is.
 */
export const SidebarModuleSearch = forwardRef<HTMLInputElement, SidebarModuleSearchProps>(
  function SidebarModuleSearch({ value, areaName, onChange, onSubmit, onFocusResults }, ref) {
    return (
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-sidebar-muted"
          aria-hidden="true"
        />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSubmit();
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              onFocusResults();
            } else if (event.key === "Escape" && value) {
              // The browser clears a search field on Escape too; this keeps the
              // drawer's own Escape (close) from firing on the same key press.
              event.stopPropagation();
              onChange("");
            }
          }}
          autoComplete="off"
          spellCheck={false}
          placeholder="Buscar módulo"
          aria-label={`Buscar en los módulos de ${areaName}`}
          className={cn(
            // sidebar-border-control (3:1 or more, DESIGN.md §3.5): an input's edge carries
            // information, so the faint sidebar-border will not do.
            "h-9 w-full min-w-0 rounded-md border border-sidebar-border-control bg-sidebar-subtle py-1 pr-8 pl-8",
            "text-sm text-sidebar-foreground placeholder:text-sidebar-muted",
            "outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground",
            "max-md:h-11 [&::-webkit-search-cancel-button]:hidden"
          )}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Limpiar búsqueda"
            className={cn(
              "absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-sidebar-muted",
              "hover:bg-sidebar-hover hover:text-sidebar-foreground",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sidebar-foreground"
            )}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }
);

/** One result: a module, or one of its pages with the module's name under it. */
export function SidebarSearchHit({ hit, onNavigate }: { hit: ModuleHit; onNavigate: () => void }) {
  if (!hit.parent) {
    return (
      <SidebarRow
        href={hit.href}
        label={hit.label}
        icon={hit.icon}
        isActive={hit.isActive}
        isCollapsed={false}
        available={hit.available}
        onNavigate={onNavigate}
      />
    );
  }
  const Icon = hit.icon;
  return (
    <Link
      href={hit.href}
      onClick={onNavigate}
      aria-current={hit.isActive ? "page" : undefined}
      className={cn(
        // Same padding, icon and gap as SidebarRow, two lines tall.
        "flex min-h-9 items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground",
        hit.isActive
          ? "bg-sidebar-active text-sidebar-foreground"
          : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground"
      )}
    >
      {/* The result you are on stays neutral, not blue: its gray second line would
          fall to 4.14:1 on the blue fill. Its icon is blue like every other one. */}
      <Icon className="size-4 shrink-0 text-sidebar-brand" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{hit.label}</span>
        <span className="block truncate text-xs font-normal text-sidebar-muted">{hit.parent}</span>
      </span>
    </Link>
  );
}
