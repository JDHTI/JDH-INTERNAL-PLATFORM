import { Palette } from "lucide-react"

import { PERMISSIONS } from "@/intranet/config/permissions"
import { defineModule } from "@/intranet/lib/modules"

export const marcaModule = defineModule({
  id: "marca",
  title: "Marca e identidad",
  description:
    "Manual de marca, identidad corporativa y design system web de JDH.",
  href: "/marca",
  icon: Palette,
  // Después de Certificados (55): es contenido de referencia, no un módulo
  // operativo, así que cierra la fila de módulos principales.
  nav: {
    section: "main",
    order: 60,
    panel: {
      title: "Cómo se ve y cómo habla JDH",
      description:
        "La referencia para usar bien la marca en piezas, documentos y pantallas.",
    },
    // Las descripciones resumen las secciones que tiene cada página.
    children: [
      {
        label: "Manual de marca",
        href: "/marca",
        description:
          "Historia, misión, valores, logo, colores, tipografía y tono de voz.",
      },
      {
        label: "Design system",
        href: "/marca/design-system",
        description: "Principios, tokens y anti-patrones de la interfaz web.",
      },
      {
        label: "Catálogo de componentes",
        href: "/marca/design-system/componentes",
        description:
          "Botones, formularios, tarjetas, tablas y demás piezas, con sus estados.",
      },
    ],
  },
  permissions: [PERMISSIONS.marca.read],
})
