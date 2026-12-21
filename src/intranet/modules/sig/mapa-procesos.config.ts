/**
 * Mapa de procesos del SIG, tal como lo aprobó el equipo SIG. Vive en código
 * (2026-12-21) para dibujarlo con la identidad de la intranet en vez de
 * mostrar una imagen. El formato original se sigue publicando en el CMS
 * (sección `sig_mapa_procesos`) y es el que se descarga.
 * Si el SIG aprueba una versión nueva, se actualiza aquí y en el CMS.
 */

export interface Proceso {
  nombre: string
  alcance: string
}

export interface GrupoProcesos {
  id: "estrategicos" | "misionales" | "apoyo"
  titulo: string
  procesos: Proceso[]
}

export const MAPA_ENTRADA = "Partes interesadas: necesidades y expectativas"
export const MAPA_SALIDA =
  "Cumplimiento de los requisitos y necesidades de las partes interesadas"

const ALCANCE_OPERACION =
  "Productos cadena de frío, seco y terminados a nivel nacional."

export const MAPA_GRUPOS: readonly GrupoProcesos[] = [
  {
    id: "estrategicos",
    titulo: "Procesos estratégicos",
    procesos: [
      {
        nombre: "Dirección",
        alcance:
          "Planeación estratégica, revisión por la dirección y recursos.",
      },
      {
        nombre: "Sistema integrado",
        alcance: "Mejora continua, auditoría, indicadores y gestión legal.",
      },
    ],
  },
  {
    id: "misionales",
    titulo: "Procesos misionales",
    // El orden es el de la cadena: se vende, se compra, se almacena y se
    // entrega. En dos columnas queda igual que en el mapa original.
    procesos: [
      { nombre: "Comercial", alcance: ALCANCE_OPERACION },
      { nombre: "Abastecimiento", alcance: ALCANCE_OPERACION },
      { nombre: "Almacenamiento", alcance: ALCANCE_OPERACION },
      { nombre: "Distribución", alcance: ALCANCE_OPERACION },
    ],
  },
  {
    id: "apoyo",
    titulo: "Procesos de apoyo",
    procesos: [
      {
        nombre: "Mantenimiento",
        alcance: "Preventivo y correctivo de los equipos y locativos.",
      },
      {
        nombre: "Recursos humanos",
        alcance:
          "Selección, contratación, evaluación y formación de personal.",
      },
    ],
  },
]
