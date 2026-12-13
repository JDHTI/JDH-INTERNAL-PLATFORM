import { Bell } from "lucide-react"

import { PERMISSIONS } from "@/intranet/config/permissions"
import { defineModule } from "@/intranet/lib/modules"

/**
 * Sin `nav`: la superficie principal es la campana del header
 * (`NotificationsPopover`), no un ítem de la barra lateral. `/notificaciones`
 * es solo la página "ver todas".
 *
 * Encendido con `/notifications?ambito=general` de internal-platform-api (API
 * #193). Los avisos en el navegador (`/perfil/notificaciones`) siguen apagados
 * aparte, con `PUSH_ENABLED`.
 */
export const notificacionesModule = defineModule({
  enabled: true,
  id: "notificaciones",
  title: "Notificaciones",
  description: "Avisos de noticias y comunicados dirigidos a ti.",
  href: "/notificaciones",
  icon: Bell,
  permissions: [PERMISSIONS.notificaciones.read],
})
