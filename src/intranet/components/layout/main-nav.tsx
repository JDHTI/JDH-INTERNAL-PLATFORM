"use client"

import * as React from "react"
import type { Route } from "next"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, Lock } from "lucide-react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/intranet/components/ui/tooltip"
import { mainNavExtras } from "@/intranet/config/main-nav.config"
import { modules } from "@/intranet/config/modules"
import { useCurrentUser } from "@/intranet/hooks/use-current-user"
import { resolveMainNav, type MainNavItem } from "@/intranet/lib/navigation"
import { cn } from "@/intranet/lib/utils"

import { NavPanel } from "./nav-panel"

// El anillo global (`--ring`) es neutral-900 en tema claro y no se vería sobre
// la barra ink: el foco usa `--color-focus-on-ink`, por dentro del ítem.
const itemBase =
  "inline-flex h-12 shrink-0 items-center gap-1.5 border-b-[3px] border-transparent px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-focus-on-ink)] [&_svg]:size-4"

// El activo se distingue por el texto blanco y la barra inferior de 3px, no
// solo por el color: se lee de un vistazo y también sin distinguir tonos de
// gris. Sin fondo sombreado, ni en el activo ni en el hover (2026-12-09).
// La barra del activo es blanca; el hover la pinta en el azul terciario
// (2026-12-11), igual que un desplegable abierto (ver `NavPanel`). El azul
// sobre ink da 2.25:1: es un destello que acompaña a las letras que se
// aclaran, no lo que marca el estado.
const itemActive = "border-[var(--color-on-ink)] text-[var(--color-on-ink)]"
// on-ink-muted sobre ink: 7.6:1.
const itemIdle =
  "text-[var(--color-on-ink-muted)] hover:border-[var(--color-tertiary)] hover:text-[var(--color-on-ink)]"

/**
 * Horizontal main navigation under the header. Items come from the module
 * registry merged with the non-module extras (`mainNavExtras`) via
 * `resolveMainNav`. Active item = white text and a 3px bottom bar, plus
 * aria-current; hover only brightens the text, no background; modules with `children` open a full-width
 * panel under the bar (`NavPanel`); disabled/locked items show a tooltip.
 *
 * The bar is ink like the header above it (fixed chrome, black in both
 * themes), so the two read as one block. Labels only, no module icons: the
 * row is text the eye scans, and the icons added width without telling the
 * items apart. Content sits in the same `--container-wide` column as the
 * page, so the first item lines up with the greeting. Its panels are ink too
 * and hang from the bar's bottom edge, so they read as the bar extending down
 * rather than a popover on top of it.
 *
 * This bar is a curated set of quick-access items — `mainNavExtras` and each
 * module's `nav.order` are chosen so the row fits without wrapping or
 * scrolling, not a listing of every module/surface. Items are `shrink-0` so
 * none of them get squished. Below `md` this bar is hidden entirely in favor
 * of `MobileBottomNav`.
 *
 * Client component: it reads the registry directly, never via props.
 */
export function MainNav({ className }: { className?: string }) {
  const pathname = usePathname()
  const { permissions } = useCurrentUser()
  const items = resolveMainNav(modules, mainNavExtras, permissions)
  // One panel open at a time; landing on another page closes it.
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [lastPathname, setLastPathname] = React.useState(pathname)
  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    setOpenId(null)
  }

  const isActive = (item: MainNavItem) =>
    item.href
      ? pathname === item.href || pathname.startsWith(`${item.href}/`)
      : false

  return (
    <div
      // `relative`: anchors the full-width `NavPanel`s to this bar.
      className={cn(
        "relative border-b border-[var(--color-ink-border)] bg-[var(--color-ink)]",
        className
      )}
    >
      <nav
        aria-label="Menú principal"
        // px-3 + el px-3 de cada ítem = los 24px del <main>: el texto del
        // primer ítem cae en la columna del saludo.
        className="mx-auto flex w-full max-w-[var(--container-wide)] items-center gap-1 px-3"
      >
        {items.map((item) => {
          const active = isActive(item)
          const alignEnd = item.align === "end"

          const inner = (
            <>
              {item.label}
              {item.locked ? <Lock className="size-3.5" /> : null}
              {item.children ? <ChevronDown className="size-4" /> : null}
            </>
          )

          // Disabled (e.g. "Sistemas corporativos" in maintenance).
          if (item.disabled) {
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <span
                    aria-disabled
                    className={cn(
                      itemBase,
                      "cursor-not-allowed text-[var(--overlay-on-dark-38)]",
                      alignEnd && "ml-auto"
                    )}
                  >
                    {inner}
                  </span>
                </TooltipTrigger>
                {item.disabledReason ? (
                  <TooltipContent>{item.disabledReason}</TooltipContent>
                ) : null}
              </Tooltip>
            )
          }

          // Item with sub-pages (e.g. Marca e identidad): a full-width panel
          // under the bar, see `NavPanel`.
          if (item.children && item.children.length > 0) {
            return (
              <NavPanel
                key={item.id}
                item={item}
                pathname={pathname}
                // DATTA GO only fits the row from 1080px (at 1024 the bar ran
                // 10px over); narrower, it is reached from «Explorar todo».
                className={cn(
                  alignEnd && "ml-auto",
                  item.id === "datta-go" && "hidden min-[1080px]:flex"
                )}
                open={openId === item.id}
                onOpenChange={(open) =>
                  setOpenId((current) =>
                    open ? item.id : current === item.id ? null : current
                  )
                }
                triggerClassName={cn(
                  itemBase,
                  active ? itemActive : itemIdle
                )}
              />
            )
          }

          // Plain link (with an optional lock tooltip, e.g. Administración).
          const link = (
            <Link
              key={item.id}
              href={(item.href ?? "/") as Route}
              aria-current={active ? "page" : undefined}
              className={cn(
                itemBase,
                active ? itemActive : itemIdle,
                alignEnd && "ml-auto"
              )}
            >
              {inner}
            </Link>
          )

          if (item.locked) {
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent>
                  Requiere permisos de administrador
                </TooltipContent>
              </Tooltip>
            )
          }

          return link
        })}
      </nav>
    </div>
  )
}
