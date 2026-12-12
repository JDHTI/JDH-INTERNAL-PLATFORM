"use client"

import * as React from "react"
import type { Route } from "next"
import { usePathname, useRouter } from "next/navigation"

import { SearchInput } from "@/intranet/components/forms/search-input"
import { modules } from "@/intranet/config/modules"
import { nombreDe, subpaginasDe } from "@/intranet/config/site-map"
import { useCurrentUser } from "@/intranet/hooks/use-current-user"
import type { ModuleDefinition } from "@/intranet/lib/modules"
import { cn } from "@/intranet/lib/utils"
import { foldText } from "@/shared/lib/utils"

interface Seccion {
  href: `/${string}`
  label: string
  /** Sección a la que pertenece, para una página interna (p. ej. Cumpleaños → Directorio). */
  parent?: string
  description?: string
}

/**
 * Inicio + los módulos que la persona ve y sus subpáginas (`site-map.ts`, las
 * mismas que lista «Explorar todo»). Una subpágina cuelga de su módulo: si la
 * persona no lo ve, tampoco la ve a ella.
 */
function seccionesPara(visibles: ModuleDefinition[]): Seccion[] {
  const secciones: Seccion[] = [
    { href: "/", label: "Inicio", description: "La portada de PIPOL." },
  ]
  for (const mod of visibles) {
    const label = nombreDe(mod)
    secciones.push({ href: mod.href, label, description: mod.description })
    for (const pagina of subpaginasDe(mod)) {
      secciones.push({ href: pagina.href, label: pagina.label, parent: label })
    }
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

/** Tres filas de tres: lo que cabe sin desplazar. El resto se acota escribiendo. */
const MAX_RESULTADOS = 9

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
 * despliega nada. Cuelga del borde inferior del header a todo el ancho, igual
 * que los paneles del menú (`NavPanel`): a la izquierda lo buscado y cuántas
 * secciones hay, a la derecha cada resultado bajo una línea superior, el
 * nombre en negrita y debajo dónde está o qué es. La opción activa (puntero o
 * flechas) lleva la línea en el azul terciario, como la sección actual en el
 * menú. Antes era una lista
 * flotante bajo el campo, y se leía pegada encima de la página.
 *
 * El root no es `relative` a propósito: el panel se posiciona contra el
 * header (`relative` en `AppHeader`) para tomar todo su ancho.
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
  const encontrados = React.useMemo(
    () => (hayTexto ? buscar(secciones, query) : []),
    [secciones, query, hayTexto]
  )
  const resultados = encontrados.slice(0, MAX_RESULTADOS)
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
  const cuantas =
    encontrados.length === 1 ? "1 sección" : `${encontrados.length} secciones`

  return (
    <div
      ref={rootRef}
      className={cn("w-full max-w-[520px]", className)}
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
        <div className="absolute inset-x-0 top-full z-[var(--z-dropdown)] max-h-[80vh] overflow-y-auto overscroll-contain border-b border-[var(--color-ink-border)] bg-[var(--color-ink)] text-[var(--color-on-ink)] [color-scheme:dark]">
          <div className="mx-auto grid w-full max-w-[var(--container-wide)] gap-8 px-6 pt-8 pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--color-on-ink-muted)]">
                Buscar en PIPOL
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight break-words">
                «{query.trim()}»
              </p>
              <p className="mt-3 max-w-[40ch] text-sm text-[var(--color-on-ink-muted)]">
                {encontrados.length === 0
                  ? "Por ahora la búsqueda encuentra secciones, no noticias ni documentos."
                  : encontrados.length > resultados.length
                    ? `${cuantas}; aquí van las ${resultados.length} primeras. Escribe más para acotar.`
                    : `${cuantas}. Flechas para moverse, Enter para abrir.`}
              </p>
            </div>

            {resultados.length > 0 ? (
              <ul
                id={LISTBOX_ID}
                role="listbox"
                aria-label="Secciones"
                className="grid content-start gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3"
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
                      "flex cursor-pointer flex-col gap-1 border-t pt-3 pb-3 transition-colors",
                      index === activa
                        ? "border-[var(--color-tertiary)]"
                        : "border-[var(--color-ink-border)]"
                    )}
                  >
                    <span className="truncate text-base font-bold">{seccion.label}</span>
                    <span className="line-clamp-2 text-sm text-[var(--color-on-ink-muted)]">
                      {seccion.parent ? `En ${seccion.parent}` : seccion.description}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-[var(--color-ink-border)] pt-3 text-base">
                Ninguna sección se llama «{query.trim()}».
              </p>
            )}
          </div>
        </div>
      ) : null}

      <p role="status" className="sr-only">
        {visible ? cuantas : ""}
      </p>
    </div>
  )
}
