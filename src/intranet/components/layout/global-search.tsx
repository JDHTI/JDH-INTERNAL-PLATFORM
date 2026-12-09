"use client"

import * as React from "react"
import type { Route } from "next"
import { usePathname, useRouter } from "next/navigation"

import { SearchInput } from "@/intranet/components/forms/search-input"
import { modules } from "@/intranet/config/modules"
import { useCurrentUser } from "@/intranet/hooks/use-current-user"
import type { ModuleDefinition } from "@/intranet/lib/modules"
import { cn } from "@/intranet/lib/utils"
import { SIG_MODULOS, sigModuloHref } from "@/intranet/modules/sig"
import { foldText } from "@/shared/lib/utils"

import { inkPanel, inkPanelRow, inkPanelRowActive } from "./ink-panel"

interface Seccion {
  href: `/${string}`
  label: string
  /** Sección a la que pertenece, para una página interna (p. ej. Cumpleaños → Directorio). */
  parent?: string
  description?: string
}

/**
 * Páginas internas que no salen del registro de módulos pero que la gente
 * busca por nombre. Cuelgan del módulo dueño: si la persona no lo ve, tampoco
 * las ve a ellas.
 */
const PAGINAS_INTERNAS: Record<string, Seccion[]> = {
  directorio: [
    { href: "/directorio/cumpleanos", label: "Cumpleaños", parent: "Directorio" },
  ],
  sig: [
    ...SIG_MODULOS.map((modulo) => ({
      href: sigModuloHref(modulo.slug),
      label: modulo.title,
      parent: "SIG",
    })),
    { href: "/sig/control-documental", label: "Control documental", parent: "SIG" },
  ],
}

/** Inicio + los módulos que la persona ve, sus desplegables y sus páginas internas. */
function seccionesPara(visibles: ModuleDefinition[]): Seccion[] {
  const secciones: Seccion[] = [{ href: "/", label: "Inicio" }]
  for (const mod of visibles) {
    const label = mod.nav?.label ?? mod.title
    secciones.push({ href: mod.href, label, description: mod.description })
    for (const child of mod.nav?.children ?? []) {
      if (child.href === mod.href) continue
      secciones.push({ href: child.href, label: child.label, parent: label })
    }
    secciones.push(...(PAGINAS_INTERNAS[mod.id] ?? []))
  }
  return secciones
}

/**
 * Primero lo que empieza por la búsqueda, luego lo que la contiene en el
 * nombre y al final lo que solo la menciona en la descripción. Sin acentos ni
 * mayúsculas: «sst» encuentra «SST y cumplimiento», «induccion» encuentra
 * «Inducción».
 */
function buscar(secciones: Seccion[], query: string): Seccion[] {
  const needle = foldText(query)
  if (!needle) return secciones
  return secciones
    .map((seccion) => {
      const label = foldText(seccion.label)
      const rank = label.startsWith(needle)
        ? 0
        : label.includes(needle)
          ? 1
          : foldText(`${seccion.parent ?? ""} ${seccion.description ?? ""}`).includes(needle)
            ? 2
            : -1
      return { seccion, rank }
    })
    .filter((hit) => hit.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((hit) => hit.seccion)
}

const LISTBOX_ID = "global-search-results"
const optionId = (index: number) => `global-search-option-${index}`

/**
 * Búsqueda del header negro. Por ahora encuentra las secciones de la vista
 * general (los módulos que la persona puede ver, sus subpáginas, Inicio), no
 * contenido: sirve para saltar a un lugar sin pasar por el menú.
 *
 * Combobox de ARIA: el foco se queda en el campo y la opción activa se anuncia
 * con `aria-activedescendant`. Flechas para moverse, Enter para abrir, Escape
 * para cerrar (y un segundo Escape borra el texto). Ctrl K (o ⌘K en Mac) lleva
 * al campo desde cualquier parte; la pista dice «Ctrl K» porque los equipos de
 * la compañía son Windows.
 *
 * El panel solo aparece cuando hay texto: enfocar el campo (o Ctrl K) no
 * despliega nada. Es ink como el header (`ink-panel.ts`), así que se lee como
 * parte de la barra y no como un popover blanco encima de ella.
 */
export function GlobalSearch({ className }: { className?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const { permissions } = useCurrentUser()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [query, setQuery] = React.useState("")
  const [open, setOpen] = React.useState(false)
  const [active, setActive] = React.useState(0)

  const secciones = React.useMemo(
    () => seccionesPara(modules.visibleTo(permissions)),
    [permissions]
  )
  const hayTexto = query.trim() !== ""
  const resultados = React.useMemo(
    () => (hayTexto ? buscar(secciones, query) : []),
    [secciones, query, hayTexto]
  )
  const visible = open && hayTexto

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  // Al llegar a otra página el panel se cierra y el campo queda limpio.
  const [lastPathname, setLastPathname] = React.useState(pathname)
  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    setOpen(false)
    setQuery("")
  }

  const abrir = (seccion: Seccion) => {
    setOpen(false)
    setQuery("")
    inputRef.current?.blur()
    if (seccion.href !== pathname) router.push(seccion.href as Route)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      if (!visible) {
        setOpen(true)
        return
      }
      if (resultados.length === 0) return
      const step = event.key === "ArrowDown" ? 1 : -1
      setActive((index) => (index + step + resultados.length) % resultados.length)
    } else if (event.key === "Enter") {
      const seccion = resultados[active]
      if (visible && seccion) {
        event.preventDefault()
        abrir(seccion)
      }
    } else if (event.key === "Escape") {
      event.preventDefault()
      if (visible) setOpen(false)
      else setQuery("")
    }
  }

  const expanded = visible && resultados.length > 0
  const activa = Math.min(active, Math.max(resultados.length - 1, 0))

  return (
    <div
      ref={rootRef}
      className={cn("relative w-full max-w-[440px]", className)}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false)
        }
      }}
    >
      <SearchInput
        ref={inputRef}
        variant="dark"
        placeholder="Buscar secciones de la intranet"
        kbdHint="Ctrl K"
        role="combobox"
        aria-label="Buscar secciones de la intranet"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={LISTBOX_ID}
        aria-activedescendant={expanded ? optionId(activa) : undefined}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => {
          if (hayTexto) setOpen(true)
        }}
        onKeyDown={onKeyDown}
      />

      {visible ? (
        <div
          className={cn(
            "absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-lg",
            inkPanel
          )}
        >
          {resultados.length > 0 ? (
            <ul
              id={LISTBOX_ID}
              role="listbox"
              aria-label="Secciones"
              className="max-h-[min(420px,70vh)] overflow-y-auto overscroll-contain p-1"
            >
              {resultados.map((seccion, index) => (
                <li
                  key={seccion.href}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activa}
                  // mousedown, no click: el blur del campo cerraría el panel
                  // antes de que llegue el click.
                  onMouseDown={(event) => {
                    event.preventDefault()
                    abrir(seccion)
                  }}
                  onMouseMove={() => setActive(index)}
                  className={cn(
                    "flex cursor-pointer items-baseline justify-between gap-3 rounded-md px-3 py-2 text-sm",
                    index === activa ? inkPanelRowActive : inkPanelRow
                  )}
                >
                  <span className="min-w-0 truncate font-medium">{seccion.label}</span>
                  {seccion.parent ? (
                    <span className="shrink-0 text-xs text-[var(--color-on-ink-muted)]">
                      {seccion.parent}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-[var(--color-on-ink-muted)]">
              Ninguna sección se llama «{query.trim()}». Por ahora la búsqueda
              encuentra secciones, no noticias ni documentos.
            </p>
          )}
        </div>
      ) : null}

      <p role="status" className="sr-only">
        {visible
          ? resultados.length === 1
            ? "1 sección"
            : `${resultados.length} secciones`
          : ""}
      </p>
    </div>
  )
}
