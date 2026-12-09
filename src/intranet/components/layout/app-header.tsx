"use client"

import Link from "next/link"

import { PipolLogo } from "@/intranet/components/common/pipol-logo"
import { ThemeSwitcher } from "@/intranet/components/common/theme-switcher"
import { notificacionesModule } from "@/intranet/modules/notificaciones/notificaciones.module"

import { GlobalSearch } from "./global-search"
import { MegaMenu } from "./mega-menu"
import { NotificationsPopover } from "./notifications-popover"
import { UserMenu } from "./user-menu"

/**
 * Intranet top bar (DESIGN.md §4.1) — black chrome, 68px. Orchestrates the
 * logo, global search, mega menu, theme switcher, notifications, and the user
 * menu. `relative` so the mega-menu panel can anchor to it and span the full
 * header width. The black band is full width; its content sits in the page's
 * `--container-wide` column with the same 24px as `<main>`, so the logo lines
 * up with the greeting and the rest of the page on wide screens. Client
 * component; no props cross the RSC boundary.
 *
 * No hamburger/drawer here — the mega menu is the *only* navigation surface
 * below `md` (it already lists every registered module, so nothing is lost).
 *
 * The mark is PIPOL, the intranet's name (2026-12-09), not the JDH logo: the
 * company signs in the footer («PIPOL × Juan D. Hoyos»). White version on the
 * ink bar, 34px tall (~83px wide), same on mobile and desktop.
 */
export function AppHeader() {
  return (
    <header className="relative border-b border-[var(--color-ink-border)] bg-[var(--color-ink)] text-[var(--color-on-ink)]">
      <div className="mx-auto flex h-[68px] w-full max-w-[var(--container-wide)] items-center gap-4 px-6">
        <Link href="/" aria-label="PIPOL, inicio" className="flex shrink-0 items-center">
          <PipolLogo tone="white" height={34} />
        </Link>

        <div className="hidden flex-1 justify-center md:flex">
          <GlobalSearch />
        </div>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <MegaMenu />
          <ThemeSwitcher variant="on-ink" />
          {notificacionesModule.enabled === false ? null : <NotificationsPopover />}
          <span
            aria-hidden
            className="mx-1 hidden h-7 w-px bg-[var(--color-ink-border)] sm:block"
          />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
