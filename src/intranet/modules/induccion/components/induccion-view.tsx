import { Route as RouteIcon } from "lucide-react"

import { EmptyState } from "@/intranet/components/common/empty-state"
import { JdhAlert } from "@/intranet/components/common/jdh-alert"
import { PageHeader } from "@/intranet/components/common/page-header"
import { Breadcrumbs } from "@/intranet/components/navigation/breadcrumbs"

import type { MiFormacion } from "../types"
import { RutaBloque } from "./ruta-bloque"

/**
 * `/induccion`: la ruta de formación de la persona. La etapa 1 es la
 * inducción general (los tres módulos del SIG), igual para todos. La etapa 2
 * son las rutas de su área, con los tramos de su rol, y las que le asignaron
 * directamente, completas; quedan bloqueadas hasta terminar la etapa 1. La
 * API decide qué ve cada quien.
 */
export function InduccionView({ formacion }: { formacion: MiFormacion | null }) {
  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Intranet", href: "/" },
          { label: "Mi ruta de formación" },
        ]}
      />
      <PageHeader
        title="Mi ruta de formación"
        description="Primero la inducción general, que es igual para todos, y después la ruta de tu área con lo que necesitas para tu cargo. Queda registro de cada lectura que confirmas y de cada evaluación que presentas."
      />

      {formacion === null ? (
        <JdhAlert variant="error" title="No pudimos cargar tu ruta">
          Intenta de nuevo en unos minutos. Si sigue igual, avísale a TI.
        </JdhAlert>
      ) : (
        <Etapas formacion={formacion} />
      )}
    </div>
  )
}

function Etapas({ formacion }: { formacion: MiFormacion }) {
  const { general, rutas, vistaPrevia } = formacion

  return (
    <div className="space-y-16 pt-4">
      {vistaPrevia ? (
        <JdhAlert variant="info" title="Vista previa">
          Como administrador ves todos los pasos desbloqueados. Lo que confirmes
          o presentes también queda registrado.
        </JdhAlert>
      ) : null}

      {general ? (
        <RutaBloque ruta={general} eyebrow="Etapa 1 · Inducción general" />
      ) : null}

      {rutas.length > 0 ? (
        rutas.map((ruta) => (
          <RutaBloque
            key={ruta.id}
            ruta={ruta}
            eyebrow={[
              "Etapa 2",
              ruta.area?.nombre,
              ruta.asignadaDirectamente ? "Asignada a ti" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            avisoBloqueo="Se habilita cuando completes la inducción general."
          />
        ))
      ) : (
        <section aria-labelledby="ruta-area" className="space-y-6">
          <header className="space-y-3">
            <p className="font-mono text-xs tracking-[0.08em] text-muted-foreground uppercase">
              Etapa 2 · Tu área
            </p>
            <h2
              id="ruta-area"
              className="text-2xl font-bold tracking-tight text-balance sm:text-3xl"
            >
              Ruta de tu área
            </h2>
          </header>
          <EmptyState
            icon={RouteIcon}
            title="Todavía no tienes una ruta asignada"
            description="La ruta de tu área se activa cuando TI te asigna a tu área con tu cargo, o cuando el líder de una ruta te la asigna. Si ya empezaste a trabajar y no la ves, pídesela al líder de tu área."
          />
        </section>
      )}
    </div>
  )
}
