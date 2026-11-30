"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { JdhAlert } from "@/intranet/components/common/jdh-alert"
import { JdhButton } from "@/intranet/components/common/jdh-button"
import { Label } from "@/intranet/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/intranet/components/ui/radio-group"

import { enviarIntento } from "../server/actions"
import type { Intento, Pregunta } from "../types"

type Aviso =
  | { tipo: "resultado"; intento: Intento }
  | { tipo: "error"; mensaje: string }

/**
 * La evaluación del paso: una opción por pregunta. La API califica; aquí solo
 * se recogen las respuestas y se muestra el resultado. Tras reprobar, las
 * respuestas se conservan para que la persona cambie solo las que quiera.
 */
export function Cuestionario({
  pasoId,
  preguntas,
  puntajeMinimo,
}: {
  pasoId: string
  preguntas: Pregunta[]
  puntajeMinimo: number | null
}) {
  const router = useRouter()
  const baseId = React.useId()
  const [respuestas, setRespuestas] = React.useState<Record<string, number>>({})
  const [enviando, setEnviando] = React.useState(false)
  const [aviso, setAviso] = React.useState<Aviso | null>(null)

  const faltantes = preguntas.filter((pregunta) => !(pregunta.id in respuestas))

  async function enviar(event: React.FormEvent) {
    event.preventDefault()
    if (faltantes.length > 0) {
      setAviso({
        tipo: "error",
        mensaje:
          faltantes.length === 1
            ? "Te falta 1 pregunta por responder."
            : `Te faltan ${faltantes.length} preguntas por responder.`,
      })
      return
    }

    setEnviando(true)
    setAviso(null)
    try {
      const resultado = await enviarIntento(
        pasoId,
        preguntas.map((pregunta) => respuestas[pregunta.id])
      )
      if (!resultado.ok) {
        setAviso({ tipo: "error", mensaje: resultado.mensaje })
        return
      }
      setAviso({ tipo: "resultado", intento: resultado.data })
      router.refresh()
    } catch {
      setAviso({ tipo: "error", mensaje: "No se pudo enviar. Intenta de nuevo." })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-8" noValidate>
      <ol className="space-y-8">
        {preguntas.map((pregunta, index) => {
          const legendId = `${baseId}-p${index}`
          return (
            <li key={pregunta.id}>
              <fieldset className="space-y-4">
                <legend id={legendId} className="font-medium text-pretty">
                  <span className="mr-2 font-mono text-xs text-muted-foreground tabular-nums">
                    {index + 1}.
                  </span>
                  {pregunta.texto}
                </legend>
                <RadioGroup
                  aria-labelledby={legendId}
                  value={
                    pregunta.id in respuestas
                      ? String(respuestas[pregunta.id])
                      : ""
                  }
                  onValueChange={(value) =>
                    setRespuestas((actuales) => ({
                      ...actuales,
                      [pregunta.id]: Number(value),
                    }))
                  }
                  className="gap-1"
                >
                  {pregunta.opciones.map((opcion, opcionIndex) => {
                    const itemId = `${legendId}-o${opcionIndex}`
                    return (
                      <div
                        key={opcionIndex}
                        className="flex min-h-11 items-center gap-3"
                      >
                        <RadioGroupItem id={itemId} value={String(opcionIndex)} />
                        <Label
                          htmlFor={itemId}
                          className="py-2 leading-snug font-normal"
                        >
                          {opcion}
                        </Label>
                      </div>
                    )
                  })}
                </RadioGroup>
              </fieldset>
            </li>
          )
        })}
      </ol>

      <div aria-live="polite">
        {aviso?.tipo === "error" ? (
          <JdhAlert variant="error" title={aviso.mensaje} />
        ) : null}
        {aviso?.tipo === "resultado" ? (
          <ResultadoIntento intento={aviso.intento} puntajeMinimo={puntajeMinimo} />
        ) : null}
      </div>

      <div className="border-t border-border pt-6">
        <JdhButton type="submit" loading={enviando}>
          Enviar respuestas
        </JdhButton>
      </div>
    </form>
  )
}

function ResultadoIntento({
  intento,
  puntajeMinimo,
}: {
  intento: Intento
  puntajeMinimo: number | null
}) {
  const detalle = `${intento.puntaje} %, ${intento.correctas} de ${intento.total} correctas`
  if (intento.aprobado) {
    return (
      <JdhAlert variant="success" title="Aprobaste la evaluación">
        Obtuviste {detalle}. El paso quedó completo.
      </JdhAlert>
    )
  }
  return (
    <JdhAlert variant="warning" title="Todavía no apruebas">
      Obtuviste {detalle}
      {puntajeMinimo !== null ? `; necesitas ${puntajeMinimo} %` : ""}. Repasa
      el contenido y vuelve a intentarlo.
    </JdhAlert>
  )
}
