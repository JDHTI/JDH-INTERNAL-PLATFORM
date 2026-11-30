/**
 * Ruta de formación de quien aprende, ya traducida del contrato de la API
 * (`GET /training/me`, ver `docs/rutas-formacion.md`). La API decide qué ve
 * cada persona y en qué estado está cada paso: la UI solo lo muestra.
 */

export type TipoPaso = "documento" | "enlace" | "sig"

/**
 * - `bloqueado`: falta un paso anterior (o la etapa general).
 * - `disponible`: se puede leer; falta confirmar la lectura.
 * - `asistencia`: lectura confirmada; falta aprobar la evaluación.
 * - `completado`: lectura confirmada y evaluación aprobada, si la hay.
 */
export type EstadoPaso = "bloqueado" | "disponible" | "asistencia" | "completado"

export interface PasoResumen {
  id: string
  tipo: TipoPaso
  titulo: string
  descripcion: string | null
  estado: EstadoPaso
  tieneEvaluacion: boolean
  puntajeMinimo: number | null
  asistenciaEn: string | null
  completadoEn: string | null
  mejorPuntaje: number | null
}

export interface Tramo {
  id: string
  titulo: string
  pasos: PasoResumen[]
}

export interface RutaProgreso {
  id: string
  slug: string
  titulo: string
  descripcion: string | null
  /** Área dueña. `null` en la ruta general, que no es de ningún área. */
  area: { slug: string; nombre: string } | null
  /** Asignada a la persona por quien gestiona la ruta, no por su área: ve todos los tramos. */
  asignadaDirectamente: boolean
  bloqueada: boolean
  totalPasos: number
  pasosCompletos: number
  tramos: Tramo[]
}

export interface MiFormacion {
  /** Admin o moderador: nada se le bloquea, para revisar las rutas. */
  vistaPrevia: boolean
  general: RutaProgreso | null
  rutas: RutaProgreso[]
}

export interface Pregunta {
  id: string
  texto: string
  opciones: string[]
}

export interface Intento {
  id: string
  puntaje: number
  aprobado: boolean
  correctas: number
  total: number
  fecha: string
}

export type SigModuloSlug = "cultura" | "gestion" | "sst-cumplimiento"

export interface PasoDetalle extends PasoResumen {
  ruta: { id: string; slug: string; titulo: string }
  tramo: { id: string; titulo: string }
  documento: {
    id: string
    nombre: string
    extension: string
    tamanoBytes: number
  } | null
  url: string | null
  sigModulo: SigModuloSlug | null
  preguntas: Pregunta[]
  intentos: Intento[]
  anteriorId: string | null
  siguienteId: string | null
}
