"use client"

import * as React from "react"
import type { Route } from "next"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutGrid } from "lucide-react"

import { jdhButtonVariants } from "@/intranet/components/common/jdh-button"
import { megaMenuGroups } from "@/intranet/config/mega-menu.config"
import { modules } from "@/intranet/config/modules"
import { nombreDe, subpaginasDe } from "@/intranet/config/site-map"
import { useCurrentUser } from "@/intranet/hooks/use-current-user"
import type { ModuleDefinition } from "@/intranet/lib/modules"
import { cn } from "@/intranet/lib/utils"
import { DATTA_GO } from "@/shared/config/datta-go"

import { inkHighlight, inkPanel } from "./ink-panel"

/**
 * «Explorar todo»: the full map of the intranet (see `mega-menu.config.ts`
 * for why it exists next to the main nav). Five groups; each module the
 * person can see, with its sub-pages indented under it. The page you are on
 * is marked like in the nav (white text, aria-current).
 *
 * A controlled disclosure panel (not a Popover): it is `absolute top-full
 * inset-x-0` inside the (relative) header, so it spans the full header width
 * and covers the nav below, in the same ink as the chrome (`ink-panel.ts`).
 * Closes on Escape (focus back to the button), on outside pointer-down and on
 * navigation. No entrance animation (MOTION 1).
 *
 * Below `md` this is the only full menu (the header has no drawer), so it
 * scrolls inside `max-h-[80vh]` on short screens.
 */
export function MegaMenu() {
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const { permissions } = useCurrentUser()
  const visibleIds = new Set(modules.visibleTo(permissions).map((mod) => mod.id))

  const [lastPathname, setLastPathname] = React.useState(pathname)
  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    setOpen(false)
  }

  React.useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }

    document.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [open])

  const groups = megaMenuGroups
    .map((group) => ({
      ...group,
      mods: group.moduleIds
        .map((id) => modules.byId(id))
        .filter(
          (mod): mod is ModuleDefinition => mod !== undefined && visibleIds.has(mod.id)
        ),
    }))
    .filter((group) => group.mods.length > 0)

  const linkClass = (href: string, sub: boolean) =>
    cn(
      "block rounded-md px-2 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-focus-on-ink)]",
      sub ? "py-1 text-sm" : "py-1.5 text-[0.9375rem] font-medium",
      // The page you are on: the tertiary blue fill with white text (7.5:1),
      // the same blue that marks the section in the bar. Hover: 8% white.
      pathname === href
        ? inkHighlight
        : sub
          ? "text-[var(--color-on-ink-muted)] hover:bg-[var(--overlay-on-dark-08)] hover:text-[var(--color-on-ink)]"
          : "text-[var(--color-on-ink)] hover:bg-[var(--overlay-on-dark-08)]"
    )

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Explorar todo"
        aria-expanded={open}
        aria-controls="mega-menu-panel"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          jdhButtonVariants({ variant: "ghost", size: "icon" }),
          "text-[var(--color-on-ink)] hover:bg-[var(--overlay-on-dark-08)]",
          open && cn(inkHighlight, "hover:bg-[var(--color-tertiary)]")
        )}
      >
        <LayoutGrid />
      </button>

      <div
        id="mega-menu-panel"
        ref={panelRef}
        role="region"
        aria-label="Explorar todo"
        hidden={!open}
        className={cn(
          "absolute inset-x-0 top-full z-[var(--z-dropdown)] max-h-[80vh] overflow-y-auto overscroll-contain border-x-0 border-t-0",
          inkPanel
        )}
      >
        <div className="mx-auto grid w-full max-w-[var(--container-wide)] gap-8 px-6 pt-8 pb-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
          {groups.map((group) => (
            <section key={group.id} aria-labelledby={`mega-${group.id}`}>
              {/* Group titles over a tertiary blue rule: the blue as a line
                  under gray text, never as the text color (2.25:1 on ink). */}
              <h2
                id={`mega-${group.id}`}
                className="mb-3 border-b-2 border-[var(--color-tertiary)] px-2 pb-2 text-sm font-medium text-[var(--color-on-ink-muted)]"
              >
                {group.title}
              </h2>
              <ul className="space-y-3">
                {group.mods.map((mod) => {
                  const subpaginas = subpaginasDe(mod)
                  return (
                    <li key={mod.id}>
                      <Link
                        href={mod.href as Route}
                        aria-current={pathname === mod.href ? "page" : undefined}
                        className={linkClass(mod.href, false)}
                      >
                        {nombreDe(mod)}
                      </Link>
                      {subpaginas.length > 0 ? (
                        <ul className="mt-0.5 ml-2 border-l border-[var(--color-ink-border)] pl-1">
                          {subpaginas.map((pagina) => (
                            <li key={pagina.href}>
                              <Link
                                href={pagina.href as Route}
                                aria-current={pathname === pagina.href ? "page" : undefined}
                                className={linkClass(pagina.href, true)}
                              >
                                {pagina.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>

        {/* DATTA GO, the workspace: not an intranet module, so it closes the
            map as its own band (on mobile this menu is the only way to it). */}
        <section
          aria-label={DATTA_GO.name}
          className="mx-auto w-full max-w-[var(--container-wide)] px-6 pb-10"
        >
          <div className="flex flex-col gap-3 border-t border-[var(--color-ink-border)] pt-6 sm:flex-row sm:items-center sm:gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- an SVG at its own size */}
            <img
              src={DATTA_GO.logo.onDark}
              alt={DATTA_GO.name}
              width={107}
              height={32}
              className="h-8 w-auto shrink-0"
            />
            <p className="max-w-[60ch] text-sm text-[var(--color-on-ink-muted)]">
              {DATTA_GO.description}
            </p>
            <div className="flex shrink-0 gap-1 sm:ml-auto">
              <Link
                href={"/datta-go" as Route}
                aria-current={pathname === "/datta-go" ? "page" : undefined}
                className={linkClass("/datta-go", false)}
              >
                Qué es
              </Link>
              <Link href={"/workspace" as Route} className={linkClass("/workspace", false)}>
                Ir a mi espacio de trabajo
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
