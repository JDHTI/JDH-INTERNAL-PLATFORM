import type { Route } from "next"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  ExternalLink,
  FileText,
  Lock,
} from "lucide-react"

import { EmptyState } from "@/intranet/components/common/empty-state"
import { JdhAlert } from "@/intranet/components/common/jdh-alert"
import { JdhButton } from "@/intranet/components/common/jdh-button"
import { Breadcrumbs } from "@/intranet/components/navigation/breadcrumbs"

import {
  formatFechaHora,
  formatTamano,
  INDUCCION_PATH,
  pasoArchivoHref,
  pasoHref,
  sigModuloHref,
} from "../induccion.config"
import type { PasoDetalle } from "../types"
import { ConfirmarLectura } from "./confirmar-lectura"
import { Cuestionario } from "./cuestionario"
import { EstadoPasoEtiqueta } from "./estado-paso"

const MIGA_RUTA = { label: "Mi ruta de formación", href: INDUCCION_PATH } as const

function Apartado({
  id,
  titulo,
  children,
}: {
  id: string
  titulo: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="space-y-4 border-t border-border pt-8">
      <h2 id={id} className="text-lg font-bold">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

/** Qué hay que leer: el archivo del repositorio, el enlace o el módulo del SIG. */
function Contenido({ paso }: { paso: PasoDetalle }) {
  if (paso.tipo === "documento" && paso.documento) {
    return (
      <div className="flex flex-col gap-4 rounded-[var(--jdh-radius-md)] border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <FileText aria-hidden className="size-5 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium break-words">{paso.documento.nombre}</p>
            <p className="text-sm text-muted-foreground">
              {paso.documento.extension.toUpperCase()} ·{" "}
              {formatTamano(paso.documento.tamanoBytes)}
            </p>
          </div>
        </div>
        <JdhButton asChild variant="secondary">
          <a href={pasoArchivoHref(paso.id)} target="_blank" rel="noopener noreferrer">
            Abrir documento
            <ExternalLink />
            <span className="sr-only">(se abre en otra pestaña)</span>
          </a>
        </JdhButton>
      </div>
    )
  }
  if (paso.tipo === "enlace" && paso.url) {
    return (
      <JdhButton asChild variant="secondary">
        <a href={paso.url} target="_blank" rel="noopener noreferrer">
          Abrir el enlace
          <ExternalLink />
          <span className="sr-only">(se abre en otra pestaña)</span>
        </a>
      </JdhButton>
    )
  }
  if (paso.tipo === "sig" && paso.sigModulo) {
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">
          Lee el módulo completo en el SIG y vuelve aquí para confirmar la
          lectura.
        </p>
        <JdhButton asChild variant="secondary">
          <Link href={sigModuloHref(paso.sigModulo) as Route}>Leer el módulo</Link>
        </JdhButton>
      </div>
    )
  }
  return (
    <p className="text-muted-foreground">
      Este paso todavía no tiene contenido. Avísale al líder del área.
    </p>
  )
}

function Evaluacion({ paso }: { paso: PasoDetalle }) {
  const minimo =
    paso.puntajeMinimo !== null
      ? `Para aprobar necesitas ${paso.puntajeMinimo} % o más.`
      : null

  if (paso.estado === "completado") {
    return (
      <JdhAlert variant="success" title="Aprobaste la evaluación">
        {paso.mejorPuntaje !== null
          ? `Tu mejor puntaje es ${paso.mejorPuntaje} %.`
          : "El paso quedó completo."}
      </JdhAlert>
    )
  }
  if (paso.estado !== "asistencia") {
    return (
      <p className="text-muted-foreground">
        La evaluación se abre cuando confirmes la lectura. {minimo}
      </p>
    )
  }
  return (
    <div className="space-y-6">
      {minimo ? <p className="text-muted-foreground">{minimo}</p> : null}
      <Cuestionario
        pasoId={paso.id}
        preguntas={paso.preguntas}
        puntajeMinimo={paso.puntajeMinimo}
      />
    </div>
  )
}

function Intentos({ paso }: { paso: PasoDetalle }) {
  if (paso.intentos.length === 0) return null
  return (
    <div className="space-y-3">
      <h3 className="font-bold">Tus intentos</h3>
      <ul className="divide-y divide-border rounded-[var(--jdh-radius-md)] border border-border text-sm">
        {paso.intentos.map((intento) => (
          <li
            key={intento.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
          >
            <span className="text-muted-foreground">
              {formatFechaHora(intento.fecha)}
            </span>
            <span className="font-medium">
              {intento.puntaje} % ({intento.correctas} de {intento.total}) ·{" "}
              {intento.aprobado ? "Aprobado" : "No aprobado"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function NavegacionPasos({ paso }: { paso: PasoDetalle }) {
  return (
    <nav
      aria-label="Pasos de la ruta"
      className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between"
    >
      {paso.anteriorId ? (
        <JdhButton asChild variant="ghost">
          <Link href={pasoHref(paso.anteriorId) as Route}>
            <ArrowLeft />
            Paso anterior
          </Link>
        </JdhButton>
      ) : (
        <JdhButton asChild variant="ghost">
          <Link href={INDUCCION_PATH as Route}>
            <ArrowLeft />
            Volver a mi ruta
          </Link>
        </JdhButton>
      )}
      {paso.siguienteId ? (
        <JdhButton asChild variant="secondary">
          <Link href={pasoHref(paso.siguienteId) as Route}>
            Paso siguiente
            <ArrowRight />
          </Link>
        </JdhButton>
      ) : (
        <JdhButton asChild variant="secondary">
          <Link href={INDUCCION_PATH as Route}>Volver a mi ruta</Link>
        </JdhButton>
      )}
    </nav>
  )
}

/**
 * Un paso de la ruta (`/induccion/[paso]`), en el orden en que se hace: leer,
 * confirmar la lectura (la asistencia) y, si el paso la tiene, presentar la
 * evaluación.
 */
export function PasoView({
  paso,
  errorArchivo,
}: {
  paso: PasoDetalle
  errorArchivo: boolean
}) {
  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Intranet", href: "/" },
          MIGA_RUTA,
          { label: paso.titulo },
        ]}
      />

      {errorArchivo ? (
        <JdhAlert variant="error" title="No se pudo abrir el documento">
          Intenta de nuevo. Si sigue fallando, avísale al líder del área.
        </JdhAlert>
      ) : null}

      <article className="space-y-8">
        <header className="space-y-3">
          <p className="font-mono text-xs tracking-[0.08em] text-muted-foreground uppercase">
            {paso.ruta.titulo} · {paso.tramo.titulo}
          </p>
          <h1 className="text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">
            {paso.titulo}
          </h1>
          {paso.descripcion ? (
            <p className="text-muted-foreground">{paso.descripcion}</p>
          ) : null}
          <EstadoPasoEtiqueta estado={paso.estado} />
        </header>

        <Apartado id="leer" titulo="1. Lee el contenido">
          <Contenido paso={paso} />
        </Apartado>

        <Apartado id="confirmar" titulo="2. Confirma la lectura">
          {paso.asistenciaEn ? (
            <p className="flex items-start gap-2">
              <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
              Confirmaste la lectura el {formatFechaHora(paso.asistenciaEn)}.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Confirma solo cuando hayas leído el contenido completo. Queda
                registrado con la fecha y la hora.
              </p>
              <ConfirmarLectura pasoId={paso.id} />
            </div>
          )}
        </Apartado>

        {paso.tieneEvaluacion ? (
          <Apartado id="evaluacion" titulo="3. Presenta la evaluación">
            <Evaluacion paso={paso} />
            <Intentos paso={paso} />
          </Apartado>
        ) : null}
      </article>

      <NavegacionPasos paso={paso} />
    </div>
  )
}

/** El paso es de la persona pero aún no le toca. */
export function PasoBloqueadoView() {
  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[{ label: "Intranet", href: "/" }, MIGA_RUTA, { label: "Paso bloqueado" }]}
      />
      <EmptyState
        icon={Lock}
        title="Este paso todavía no está disponible"
        description="Completa primero los pasos anteriores de tu ruta. Las rutas de área se habilitan cuando terminas la inducción general."
      >
        <JdhButton asChild variant="secondary">
          <Link href={INDUCCION_PATH as Route}>Volver a mi ruta</Link>
        </JdhButton>
      </EmptyState>
    </div>
  )
}

export function PasoErrorView() {
  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Intranet", href: "/" }, MIGA_RUTA]} />
      <JdhAlert variant="error" title="No pudimos cargar este paso">
        Intenta de nuevo en unos minutos. Si sigue igual, avísale a TI.
      </JdhAlert>
    </div>
  )
}
