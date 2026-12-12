"use client"

import type { Route } from "next"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { ChevronDown, IdCard, LayoutGrid, LogOut, User } from "lucide-react"

import { WORKSPACE_PATH } from "@/shared/config/general.config"
import { logoutSession } from "@/shared/lib/api-client"

import { InitialsAvatar } from "@/intranet/components/common/initials-avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/intranet/components/ui/dropdown-menu"
import { useCurrentUser } from "@/intranet/hooks/use-current-user"
import { useMiCumpleanos } from "@/intranet/hooks/use-mi-cumpleanos"
import { cn } from "@/intranet/lib/utils"
import { empleadoHref } from "@/intranet/modules/directorio"

import { inkPanel } from "./ink-panel"

/**
 * Header trigger sits in the middle of the 68px bar (44px tall), so 12px
 * below it is the bar's bottom edge and 1px more clears its border.
 */
const BORDE_DEL_HEADER = 13

/** Under the pointer or the arrow keys: 8% white, white text. */
const itemClass =
  "gap-3 rounded-md px-2 py-2 text-sm text-[var(--color-on-ink-muted)] focus:bg-[var(--overlay-on-dark-08)] focus:text-[var(--color-on-ink)] not-data-[variant=destructive]:focus:**:text-[var(--color-on-ink)]"

/**
 * Menú de la persona en el header. Un solo control, con la misma forma que
 * los otros del header (44px, hover en blanco al 8%, abierto en el azul
 * terciario): la
 * foto y el nombre, y el chevron. El cargo ya no va en la barra; va en el
 * panel, con el correo.
 *
 * El panel cuelga del borde inferior del header, en ink y sin esquinas
 * superiores, como los paneles del menú y los resultados del buscador: se lee
 * como parte de la barra y no como una tarjeta blanca encima de la página.
 * Sin animación de entrada (MOTION 1). Es un `DropdownMenu` de Radix, así que
 * flechas, Enter y Escape funcionan como en cualquier menú.
 *
 * Antes la foto era un enlace aparte al perfil público; ahora ese destino es
 * el primer ítem («Ver mi ficha en el directorio») y la foto abre el menú
 * junto con el nombre: dos destinos pegados en la barra se confundían.
 * «Mi perfil» sigue yendo a `/perfil`, la configuración privada. El tema vive
 * solo en el `ThemeSwitcher` del header.
 *
 * Avatar de 32px en la barra, con aire para el marco de globos el día del
 * cumpleaños (`useMiCumpleanos`).
 */
export function UserMenu() {
  const { user, isPending } = useCurrentUser()
  const router = useRouter()
  const queryClient = useQueryClient()
  const cumpleanosHoy = useMiCumpleanos(Boolean(user))

  if (isPending || !user) {
    return (
      <div
        aria-hidden
        className="size-8 animate-pulse rounded-full bg-[var(--overlay-on-dark-08)]"
      />
    )
  }

  const profileHref = user.employeeId
    ? (empleadoHref(user.employeeId) as Route)
    : null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Menú de ${user.name}`}
          className="flex h-11 items-center gap-2.5 rounded-lg pr-2 pl-1.5 text-left transition-colors outline-none hover:bg-[var(--overlay-on-dark-08)] focus-visible:ring-2 focus-visible:ring-[var(--color-focus-on-ink)] data-[state=open]:bg-[var(--color-tertiary)] [&[data-state=open]_svg]:text-[var(--color-on-tertiary)]"
        >
          <InitialsAvatar
            name={user.name}
            src={user.photoUrl ?? undefined}
            size="sm"
            tone="ink"
            birthday={cumpleanosHoy}
            surface="ink"
          />
          <span className="hidden max-w-[16ch] truncate text-sm font-medium text-[var(--color-on-ink)] sm:block">
            {user.name}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 text-[var(--color-on-ink-muted)] transition-transform in-data-[state=open]:rotate-180"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={BORDE_DEL_HEADER}
        className={cn(
          "w-[300px] rounded-t-none rounded-b-lg border-t-0 p-2 data-open:animate-none data-closed:animate-none",
          inkPanel
        )}
      >
        <div className="flex items-center gap-3 px-2 pt-2 pb-3">
          <InitialsAvatar
            name={user.name}
            src={user.photoUrl ?? undefined}
            size="lg"
            tone="ink"
            surface="ink"
          />
          <div className="min-w-0">
            <p className="truncate text-base font-bold">{user.name}</p>
            {user.jobTitle ? (
              <p className="truncate text-sm text-[var(--color-on-ink-muted)]">
                {user.jobTitle}
              </p>
            ) : null}
            <p className="truncate text-sm text-[var(--color-on-ink-muted)]">
              {user.email}
            </p>
          </div>
        </div>

        <DropdownMenuSeparator className="mx-0 bg-[var(--color-ink-border)]" />

        {profileHref ? (
          <DropdownMenuItem asChild className={itemClass}>
            <Link href={profileHref}>
              <IdCard />
              Ver mi ficha en el directorio
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild className={itemClass}>
          <Link href="/perfil">
            <User />
            Mi perfil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}>
          <Link href={WORKSPACE_PATH}>
            <LayoutGrid />
            Mi espacio de trabajo
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="mx-0 bg-[var(--color-ink-border)]" />

        <DropdownMenuItem
          className={itemClass}
          onSelect={() => {
            void logoutSession()
              .catch(() => undefined)
              .finally(() => {
                queryClient.clear()
                router.replace("/login")
              })
          }}
        >
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
