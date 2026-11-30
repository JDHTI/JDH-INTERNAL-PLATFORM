"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { JdhButton } from "@/intranet/components/common/jdh-button"

import { confirmarAsistencia } from "../server/actions"

/**
 * Registra la asistencia al paso. La confirmación es lo que queda como
 * constancia de que la persona leyó el contenido: por eso el botón dice
 * exactamente eso, y no un genérico «Marcar como visto».
 */
export function ConfirmarLectura({ pasoId }: { pasoId: string }) {
  const router = useRouter()
  const [guardando, setGuardando] = React.useState(false)

  async function confirmar() {
    setGuardando(true)
    try {
      const resultado = await confirmarAsistencia(pasoId)
      if (!resultado.ok) {
        toast.error(resultado.mensaje)
        return
      }
      toast.success("Lectura confirmada.")
      router.refresh()
    } catch {
      toast.error("No se pudo guardar. Intenta de nuevo.")
    } finally {
      setGuardando(false)
    }
  }

  return (
    <JdhButton onClick={confirmar} loading={guardando}>
      Confirmo que leí este contenido
    </JdhButton>
  )
}
