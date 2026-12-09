import { JdhCard } from "@/intranet/components/cards/jdh-card"
import { InitialsAvatar } from "@/intranet/components/common/initials-avatar"
import { SectionHeader } from "@/intranet/components/common/section-header"

import { empleadoHref, formatFechaIngreso } from "../directorio.config"
import type { EmpleadoDetalle } from "../types"

/**
 * "Conoce a nuestros nuevos integrantes": los últimos ingresos a la compañía
 * según `EmployeeDetail.hireDate` (ver `getNuevosIngresos`, recortado a
 * `NUEVOS_INGRESOS_LIMIT` en `page.tsx`).
 *
 * Vive en la columna derecha de la home, debajo de los quinquenios
 * (2026-12-09): antes era un carrusel a todo el ancho al pie de la página, y
 * esa columna quedaba vacía al lado del contenido semanal. Ahora las tarjetas
 * van una debajo de otra y ocupan ese espacio.
 *
 * Cada tarjeta es la misma `JdhCard` centrada de antes, enlazada al perfil
 * del directorio: avatar, nombre, cargo, área · sede y la fecha de ingreso.
 * El avatar baja de 96px a 64px (la versión grande de la foto cuando existe,
 * `photoUrlGrande`): en la columna angosta el de 96px pesaba más que el texto.
 *
 * Server Component (sin carrusel ya no necesita estado). No renderiza nada si
 * no hay ingresos con fecha conocida (directorio recién sembrado, o el
 * backend caído: `queries.ts` degrada a lista vacía).
 */
export function NuevosIngresos({
  empleados,
}: {
  empleados: EmpleadoDetalle[]
}) {
  if (empleados.length === 0) return null

  return (
    <section className="space-y-4">
      <SectionHeader
        eyebrow="Bienvenidos"
        title="Conoce a nuestros nuevos integrantes"
        size="compact"
      />

      <ul className="space-y-4">
        {empleados.map((empleado) => (
          <li key={empleado.id}>
            <JdhCard href={empleadoHref(empleado.id)} size="sm">
              <JdhCard.Body className="items-center text-center">
                <InitialsAvatar
                  name={empleado.nombre}
                  src={empleado.photoUrlGrande ?? empleado.photoUrl ?? undefined}
                  size="xl"
                  className="size-16 text-xl"
                />
                <JdhCard.Title className="mt-2">{empleado.nombre}</JdhCard.Title>
                <JdhCard.Description>{empleado.cargo}</JdhCard.Description>
                <JdhCard.Meta>
                  {[empleado.area, empleado.sede].filter(Boolean).join(" · ")}
                </JdhCard.Meta>
                {/* `w-full` porque el body centra sus hijos (`items-center`):
                    sin esto el divisor de `separated` mediría lo que mide el
                    texto, no el ancho de la tarjeta. */}
                {empleado.fechaIngreso ? (
                  <JdhCard.Footer separated className="w-full justify-center">
                    <JdhCard.Meta>
                      Ingresó el {formatFechaIngreso(empleado.fechaIngreso)}
                    </JdhCard.Meta>
                  </JdhCard.Footer>
                ) : null}
              </JdhCard.Body>
            </JdhCard>
          </li>
        ))}
      </ul>
    </section>
  )
}
