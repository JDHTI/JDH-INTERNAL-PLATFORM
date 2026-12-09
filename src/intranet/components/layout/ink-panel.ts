/**
 * Panels that open from the black chrome (the header search results, the
 * main-nav dropdowns) are ink too, so they read as part of the bar and not as
 * a white popover dropped on top of it. The edge is a 16% white line, not a
 * shadow: a shadow does not show against the dark page or the ink bar.
 *
 * Contrast on ink: on-ink 16:1, on-ink-muted 7.6:1; on the active row
 * (overlay-on-dark-12 over ink, ~#383836) on-ink-muted stays above 6:1.
 *
 * The scrollbar follows the panel, not the page theme: `color-scheme: dark`
 * gives the native dark track and arrows, and a thin thumb in the 38% white
 * of the bar's controls, so in light theme it is not a white system bar
 * stuck to a black panel.
 */
export const inkPanel =
  "border border-[var(--overlay-on-dark-16)] bg-[var(--color-ink)] text-[var(--color-on-ink)] shadow-none ring-0 [color-scheme:dark] [scrollbar-color:var(--overlay-on-dark-38)_transparent] [scrollbar-width:thin]"

/** A row at rest: muted text, white on hover. */
export const inkPanelRow =
  "text-[var(--color-on-ink-muted)] hover:bg-[var(--overlay-on-dark-08)] hover:text-[var(--color-on-ink)]"

/** The highlighted row (keyboard selection or the current page). */
export const inkPanelRowActive =
  "bg-[var(--overlay-on-dark-12)] text-[var(--color-on-ink)]"
