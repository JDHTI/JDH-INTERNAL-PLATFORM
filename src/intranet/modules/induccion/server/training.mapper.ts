import "server-only"

import type {
  EstadoPaso,
  Intento,
  MiFormacion,
  PasoDetalle,
  PasoResumen,
  RutaProgreso,
  SigModuloSlug,
  TipoPaso,
} from "../types"

/** Respuestas de internal-platform-api tal cual (`app/modules/training`). */

type StepStatusDto = "locked" | "available" | "attended" | "completed"

interface StepSummaryDto {
  id: string
  kind: TipoPaso
  title: string
  description: string | null
  status: StepStatusDto
  has_quiz: boolean
  passing_score: number | null
  attended_at: string | null
  completed_at: string | null
  best_score: number | null
}

interface RouteProgressDto {
  id: string
  slug: string
  title: string
  description: string | null
  /** Null on the general route: it belongs to no area. */
  owner_area: { slug: string; name: string } | null
  assigned_directly?: boolean
  locked: boolean
  total_steps: number
  completed_steps: number
  sections: { id: string; title: string; steps: StepSummaryDto[] }[]
}

export interface TrainingMeDto {
  preview: boolean
  general: RouteProgressDto | null
  routes: RouteProgressDto[]
}

export interface AttemptDto {
  id: string
  score: number
  passed: boolean
  correct_count: number
  total: number
  created_at: string
}

export interface StepDetailDto extends StepSummaryDto {
  route: { id: string; slug: string; title: string }
  section: { id: string; title: string }
  document: {
    id: string
    name: string
    extension: string
    size_bytes: number
  } | null
  url: string | null
  sig_modulo: SigModuloSlug | null
  questions: { id: string; text: string; options: string[] }[]
  attempts: AttemptDto[]
  previous_step_id: string | null
  next_step_id: string | null
}

const ESTADOS: Record<StepStatusDto, EstadoPaso> = {
  locked: "bloqueado",
  available: "disponible",
  attended: "asistencia",
  completed: "completado",
}

function toPaso(step: StepSummaryDto): PasoResumen {
  return {
    id: step.id,
    tipo: step.kind,
    titulo: step.title,
    descripcion: step.description,
    // Un estado que esta UI no conoce se trata como bloqueado: mejor no
    // ofrecer una acción que la API rechazaría.
    estado: ESTADOS[step.status] ?? "bloqueado",
    tieneEvaluacion: step.has_quiz,
    puntajeMinimo: step.passing_score,
    asistenciaEn: step.attended_at,
    completadoEn: step.completed_at,
    mejorPuntaje: step.best_score,
  }
}

function toRuta(route: RouteProgressDto): RutaProgreso {
  return {
    id: route.id,
    slug: route.slug,
    titulo: route.title,
    descripcion: route.description,
    area: route.owner_area
      ? { slug: route.owner_area.slug, nombre: route.owner_area.name }
      : null,
    // La ruta general no tiene asignaciones: llega sin el campo.
    asignadaDirectamente: route.assigned_directly === true,
    bloqueada: route.locked,
    totalPasos: route.total_steps,
    pasosCompletos: route.completed_steps,
    tramos: route.sections.map((section) => ({
      id: section.id,
      titulo: section.title,
      pasos: section.steps.map(toPaso),
    })),
  }
}

export function toMiFormacion(dto: TrainingMeDto): MiFormacion {
  return {
    vistaPrevia: dto.preview,
    general: dto.general ? toRuta(dto.general) : null,
    rutas: dto.routes.map(toRuta),
  }
}

export function toIntento(attempt: AttemptDto): Intento {
  return {
    id: attempt.id,
    puntaje: attempt.score,
    aprobado: attempt.passed,
    correctas: attempt.correct_count,
    total: attempt.total,
    fecha: attempt.created_at,
  }
}

export function toPasoDetalle(dto: StepDetailDto): PasoDetalle {
  return {
    ...toPaso(dto),
    ruta: { id: dto.route.id, slug: dto.route.slug, titulo: dto.route.title },
    tramo: { id: dto.section.id, titulo: dto.section.title },
    documento: dto.document
      ? {
          id: dto.document.id,
          nombre: dto.document.name,
          extension: dto.document.extension,
          tamanoBytes: dto.document.size_bytes,
        }
      : null,
    url: dto.url,
    sigModulo: dto.sig_modulo,
    preguntas: dto.questions.map((question) => ({
      id: question.id,
      texto: question.text,
      opciones: question.options,
    })),
    intentos: dto.attempts.map(toIntento),
    anteriorId: dto.previous_step_id,
    siguienteId: dto.next_step_id,
  }
}
