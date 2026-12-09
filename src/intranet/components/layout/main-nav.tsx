"use client"

import type { Route } from "next"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, Lock } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/intranet/components/ui/dropdown-menu"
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

// El anillo global (`--ring`) es neutral-900 en tema claro y no se vería sobre
// la barra ink: el foco usa `--color-focus-on-ink`, por dentro del ítem.
const itemBase =
  "inline-flex h-12 shrink-0 items-center gap-1.5 border-b-[3px] border-transparent px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-focus-on-ink)] [&_svg]:size-4"

// El activo se distingue por tres cosas a la vez (texto blanco, fondo y la
// barra inferior de 3px), no solo por el color: se lee de un vistazo y
// también sin distinguir tonos de gris.
const itemActive =
  "border-[var(--color-on-ink)] bg-[var(--overlay-on-dark-12)] text-[var(--color-on-ink)]"
// on-ink-muted sobre ink: 7.6:1.
const itemIdle =
  "text-[var(--color-on-ink-muted)] hover:bg-[var(--overlay-on-dark-08)] hover:text-[var(--color-on-ink)]"

/**
 * Horizontal main navigation under the header. Items come from the module
 * registry merged with the non-module extras (`mainNavExtras`) via
 * `resolveMainNav`. Active item = white text, tinted background and a 3px
 * bottom bar, plus aria-current; modules with `children` render a dropdown;
 * disabled/locked items show a tooltip.
 *
 * The bar is ink like the header above it (fixed chrome, black in both
 * themes), so the two read as one block. Labels only, no module icons: the
 * row is text the eye scans, and the icons added width without telling the
 * items apart. Content sits in the same `--container-wide` column as the
 * page, so the first item lines up with the greeting. The dropdown panels it
 * opens keep the theme-reactive popover tokens, like every other overlay.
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

  const isActive = (item: MainNavItem) =>
    item.href
      ? pathname === item.href || pathname.startsWith(`${item.href}/`)
      : false

  return (
    <div
      className={cn(
        "border-b border-[var(--color-ink-border)] bg-[var(--color-ink)]",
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

          // Dropdown parent (module with children, e.g. Documentos).
          if (item.children && item.children.length > 0) {
            return (
              <DropdownMenu key={item.id}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      itemBase,
                      active ? itemActive : itemIdle,
                      alignEnd && "ml-auto"
                    )}
                  >
                    {inner}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[280px]">
                  {item.children.map((child) => (
                    <DropdownMenuItem key={child.href} asChild>
                      <Link href={child.href as Route}>{child.label}</Link>
                    </DropdownMenuItem>
                  ))}
                  {item.childrenFooter ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link
                          href={item.childrenFooter.href as Route}
                          className="font-medium"
                        >
                          {item.childrenFooter.label}
                        </Link>
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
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
