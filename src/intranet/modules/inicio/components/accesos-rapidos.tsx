import type { Route } from "next"
import Link from "next/link"

import { modules } from "@/intranet/config/modules"
import { nombreDe } from "@/intranet/config/site-map"
import { cn } from "@/intranet/lib/utils"

/**
 * Módulos a la mano desde la home, en este orden: lo que más se busca en el
 * día a día. Salen del registro de módulos, así que nunca apuntan a una
 * página que no existe, y se filtran por los permisos de la persona.
 */
const ACCESOS = ["directorio", "sig", "autogestion", "catalogo", "induccion", "ayuda"]

/**
 * «Accesos rápidos» de la columna derecha de la home, debajo de los
 * comunicados: seis módulos con su ícono, en dos columnas. Server Component:
 * los permisos llegan de la sesión ya resuelta en `page.tsx`
 * (`requireUser()`). Con el hook de cliente (`useCurrentUser`) el servidor
 * no tenía permisos, no pintaba nada y el navegador sí: error de
 * hidratación.
 */
export function AccesosRapidos({
  permissions,
  className,
}: {
  permissions: readonly string[]
  className?: string
}) {
  const visibles = new Set(modules.visibleTo(permissions).map((mod) => mod.id))
  const accesos = ACCESOS.map((id) => modules.byId(id)).filter(
    (mod) => mod !== undefined && visibles.has(mod.id)
  )

  if (accesos.length === 0) return null

  return (
    <section
      aria-labelledby="accesos-rapidos"
      className={cn(
        "rounded-[var(--jdh-radius-md)] border border-border bg-card p-5",
        className
      )}
    >
      <h2 id="accesos-rapidos" className="text-base font-bold">
        Accesos rápidos
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {accesos.map((mod) => {
          if (!mod) return null
          const Icon = mod.icon
          return (
            <li key={mod.id}>
              <Link
                href={mod.href as Route}
                className="flex h-11 items-center gap-2.5 rounded-[var(--jdh-radius-sm)] border border-border px-3 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
              >
                <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{nombreDe(mod)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
