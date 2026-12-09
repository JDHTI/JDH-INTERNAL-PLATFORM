import { Calendar } from "lucide-react"

import { EmptyState } from "@/intranet/components/common/empty-state"
import { PageHeader } from "@/intranet/components/common/page-header"
import { Breadcrumbs } from "@/intranet/components/navigation/breadcrumbs"
import { buildCalendarGrid, currentMesId } from "@/intranet/lib/date"

import type { Empleado } from "../types"
import { CumpleanosMiniCalendario } from "./cumpleanos-mini-calendario"
import { CumpleanosProximos } from "./cumpleanos-proximos"
import { DirectorioTabs } from "./directorio-tabs"

/** "YYYY-MM-DD" de hoy en Colombia, sin importar el huso del servidor. */
function hoyEnColombia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(now)
}

/**
 * Route-facing view de "Directorio de cumpleaños" (`/directorio/cumpleanos`),
 * a donde lleva «Ver todos» de la casilla de cumpleaños de la home. Server
 * Component: recibe los empleados con fecha desde `page.tsx`
 * (`getProximosCumpleanos`).
 *
 * Desde `lg:` en dos columnas: el calendario del mes a la izquierda
 * (`CumpleanosMiniCalendario`, con su cambio de mes, hoy relleno y el modal
 * por día) y los cumpleaños de la semana a la derecha, con flechas para
 * cambiar de semana (`CumpleanosProximos`): siete días como mucho, que caben
 * en el alto del calendario. En mobile, el
 * calendario arriba. Sin buscador ni filtro de sede: alcance simple, no se
 * pidió.
 */
export function CumpleanosView({ empleados }: { empleados: Empleado[] }) {
  const mes = currentMesId()
  const dias = buildCalendarGrid(mes)

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[{ label: "Intranet", href: "/" }, { label: "Directorio" }]}
      />
      <PageHeader
        title="Directorio de cumpleaños"
        description="El calendario del mes y los próximos cumpleaños del equipo, en orden cronológico."
      />

      <DirectorioTabs />

      {empleados.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No hay cumpleaños para mostrar"
          description="Todavía no hay fechas de nacimiento cargadas en el directorio."
        />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <CumpleanosMiniCalendario mes={mes} dias={dias} cumpleanos={empleados} />
          <CumpleanosProximos hoy={hoyEnColombia()} cumpleanos={empleados} />
        </div>
      )}
    </div>
  )
}
