import { Circle, CircleCheck, CircleDot, Lock, type LucideIcon } from "lucide-react"

import { cn } from "@/intranet/lib/utils"

import { ESTADO_LABEL } from "../induccion.config"
import type { EstadoPaso } from "../types"

const ICONO: Record<EstadoPaso, LucideIcon> = {
  bloqueado: Lock,
  disponible: Circle,
  asistencia: CircleDot,
  completado: CircleCheck,
}

/** Icono del estado de un paso. Decorativo: siempre va junto a su texto. */
export function EstadoPasoIcono({
  estado,
  className,
}: {
  estado: EstadoPaso
  className?: string
}) {
  const Icon = ICONO[estado]
  return (
    <Icon
      aria-hidden
      className={cn(
        "size-5 shrink-0",
        estado === "bloqueado" ? "text-muted-foreground" : "text-foreground",
        className
      )}
    />
  )
}

/** Icono y texto del estado, para la cabecera del paso. */
export function EstadoPasoEtiqueta({ estado }: { estado: EstadoPaso }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium">
      <EstadoPasoIcono estado={estado} className="size-4" />
      {ESTADO_LABEL[estado]}
    </span>
  )
}
