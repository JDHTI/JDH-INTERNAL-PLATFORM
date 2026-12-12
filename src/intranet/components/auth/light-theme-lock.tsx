"use client"

import * as React from "react"

/** The theme the person chose, as the root layout's script reads it. */
function storedMode(): "light" | "dark" {
  const stored = localStorage.getItem("jdh-theme")
  if (stored === "dark" || stored === "light") return stored
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function apply(mode: "light" | "dark") {
  document.documentElement.classList.toggle("dark", mode === "dark")
  document.documentElement.style.colorScheme = mode
}

/**
 * Keeps the sign-in screen light whatever theme the person uses. On a full
 * load the root layout's script already decides light for `/login`; this
 * covers arriving without one (signing out does `router.replace("/login")`,
 * and `<html>` keeps the `dark` class). Leaving the screen restores the
 * stored theme. Layout effect, so the swap lands before paint.
 */
export function LightThemeLock() {
  React.useLayoutEffect(() => {
    apply("light")
    return () => {
      try {
        apply(storedMode())
      } catch {
        // localStorage blocked: the next full load sets the theme again.
      }
    }
  }, [])

  return null
}
