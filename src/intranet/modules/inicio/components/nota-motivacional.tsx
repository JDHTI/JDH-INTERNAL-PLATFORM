import type { FraseMotivacional } from "../types"

/**
 * La frase motivacional del pool (`getFraseMotivacional`), justo debajo del
 * saludo del hero (`HomeGreeting`), como su continuación.
 *
 * Solo texto entre comillas tipográficas, sin ícono ni tarjeta. Un escalón
 * por debajo del saludo: 18–20px, peso medio, el color del hero al 85% (ink
 * sobre la pared clara del banner, blanco sobre ink en mobile).
 *
 * Se omite por completo si no hay frase (CMS sin sembrar o caído), igual que
 * el resto de bloques de la home: el saludo queda solo.
 */
export function NotaMotivacional({
  frase,
}: {
  frase: FraseMotivacional | null
}) {
  if (!frase) return null

  return (
    <blockquote className="max-w-2xl text-lg leading-snug font-medium text-balance opacity-85 sm:text-xl">
      “{frase.texto}”
    </blockquote>
  )
}
