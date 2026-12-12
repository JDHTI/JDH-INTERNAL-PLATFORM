"use client"

import * as React from "react"
import type { Route } from "next"
import Link from "next/link"
import { ChevronDown } from "lucide-react"

import type { MainNavItem } from "@/intranet/lib/navigation"
import { cn } from "@/intranet/lib/utils"

/** Margin to cross from the button to the panel without it closing. */
const CLOSE_DELAY = 140

/**
 * A main-nav item with sub-pages (today, Marca e identidad). Instead of a
 * floating dropdown, it opens a panel that hangs from the bar's bottom edge
 * across the full width, in the same ink: the group's title and one sentence
 * on the left, the destinations on the right, each under a top rule. Same
 * pattern as the header of jdh-blog-ui (`nav-dropdown.tsx`), so both JDH
 * sites open their menus the same way.
 *
 * The panel lives inside this item's wrapper, right after the button, so Tab
 * goes button → its links → next nav item. Opens on mouse hover and on click
 * or Enter/Space; closes on Escape (focus back to the button), when the mouse
 * leaves, when focus moves out, or on choosing a link. No entrance animation
 * (the intranet's MOTION dial is 1). `MainNav` holds the open state, so only
 * one panel is open at a time, and positions the panel (`relative` on its
 * root).
 */
export function NavPanel({
  item,
  open,
  onOpenChange,
  pathname,
  triggerClassName,
  className,
}: {
  item: MainNavItem
  open: boolean
  onOpenChange: (open: boolean) => void
  pathname: string
  triggerClassName: string
  /** On the wrapper, e.g. `ml-auto` for an item aligned to the end. */
  className?: string
}) {
  const id = React.useId()
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const pointerType = React.useRef<string | null>(null)
  const closeTimer = React.useRef<number | undefined>(undefined)

  const cancelClose = () => window.clearTimeout(closeTimer.current)
  const close = () => {
    cancelClose()
    onOpenChange(false)
  }

  React.useEffect(() => cancelClose, [])

  const links = [...(item.children ?? []), ...(item.childrenFooter ? [item.childrenFooter] : [])]

  return (
    <div
      className={cn("flex self-stretch", className)}
      // Hover only with a mouse: on touch the tap fires a synthetic
      // mouseenter right before the click, which opened and closed the panel
      // in the same gesture.
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return
        cancelClose()
        onOpenChange(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return
        cancelClose()
        closeTimer.current = window.setTimeout(() => onOpenChange(false), CLOSE_DELAY)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close()
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          close()
          buttonRef.current?.focus()
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onPointerDown={(event) => {
          pointerType.current = event.pointerType
        }}
        onClick={() => {
          // With a mouse, hover already opened it: the click keeps it open
          // instead of toggling it shut. Keyboard and touch toggle.
          if (pointerType.current === "mouse") onOpenChange(true)
          else onOpenChange(!open)
          pointerType.current = null
        }}
        className={cn(
          triggerClassName,
          "group/trigger aria-expanded:border-[var(--color-tertiary)] aria-expanded:text-[var(--color-on-ink)]"
        )}
      >
        {item.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- an SVG at its own size
          <img
            src={item.logo.src}
            alt={item.label}
            width={item.logo.width}
            height={item.logo.height}
            // Muted at rest like the text items (64% white, 7.6:1 on ink),
            // full white on hover, while open, or on its own page.
            className={cn(
              "h-5 w-auto transition-opacity group-hover/trigger:opacity-100 group-aria-expanded/trigger:opacity-100",
              item.href && (pathname === item.href || pathname.startsWith(`${item.href}/`))
                ? "opacity-100"
                : "opacity-[0.64]"
            )}
          />
        ) : (
          item.label
        )}
        <ChevronDown aria-hidden className={cn(open && "rotate-180")} />
      </button>

      <div
        id={id}
        hidden={!open}
        className="absolute inset-x-0 top-full z-[var(--z-dropdown)] border-b border-[var(--color-ink-border)] bg-[var(--color-ink)] text-[var(--color-on-ink)]"
      >
        <div className="mx-auto grid w-full max-w-[var(--container-wide)] gap-8 px-6 pt-8 pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12">
          <div>
            {/* With a logo the label would repeat its name right above it. */}
            {item.panel?.logo ? null : (
              <p className="text-sm font-medium text-[var(--color-on-ink-muted)]">{item.label}</p>
            )}
            {item.panel ? (
              <>
                {item.panel.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- an SVG at its own size, nothing for next/image to optimize
                  <img
                    src={item.panel.logo.src}
                    alt={item.panel.title}
                    width={item.panel.logo.width}
                    height={item.panel.logo.height}
                    className="h-10 w-auto"
                  />
                ) : (
                  <p className="mt-2 text-2xl font-bold tracking-tight text-balance">
                    {item.panel.title}
                  </p>
                )}
                <p className="mt-3 max-w-[40ch] text-sm text-[var(--color-on-ink-muted)]">
                  {item.panel.description}
                </p>
              </>
            ) : null}
          </div>

          <ul className={cn("grid gap-6", links.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {links.map((link) => {
              const current = pathname === link.href
              return (
                <li key={link.href}>
                  <Link
                    href={link.href as Route}
                    aria-current={current ? "page" : undefined}
                    onClick={close}
                    // The page you are on: the top rule in the tertiary blue,
                    // like the active item of the bar. Hover: the rule in white.
                    className={cn(
                      "flex h-full flex-col gap-2 border-t pt-4 pb-2 transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-focus-on-ink)]",
                      current
                        ? "border-[var(--color-tertiary)]"
                        : "border-[var(--color-ink-border)] hover:border-[var(--color-on-ink)]"
                    )}
                  >
                    <span className="text-base font-bold">{link.label}</span>
                    {link.description ? (
                      <span className="text-sm text-[var(--color-on-ink-muted)]">
                        {link.description}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
