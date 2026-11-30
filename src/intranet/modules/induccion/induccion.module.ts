import { GraduationCap } from "lucide-react"

import { PERMISSIONS } from "@/intranet/config/permissions"
import { defineModule } from "@/intranet/lib/modules"

/**
 * Ocupa el `order: 40` que antes tenía Eventos en la barra principal (Eventos
 * salió de la barra, ver `eventos.module.ts`): queda entre los cuatro
 * primeros módulos `main`, así que también aparece en la barra móvil.
 */
export const induccionModule = defineModule({
  id: "induccion",
  title: "Mi ruta de formación",
  description:
    "La inducción general y la ruta de tu área según tu cargo, con registro de lectura y evaluación.",
  href: "/induccion",
  icon: GraduationCap,
  nav: { section: "main", order: 40, label: "Inducción" },
  permissions: [PERMISSIONS.induccion.read],
})
