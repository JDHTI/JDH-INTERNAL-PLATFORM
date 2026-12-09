import { Quote } from "lucide-react"

import type { FraseMotivacional } from "../types"

/**
 * La frase motivacional del pool (`getFraseMotivacional`), flotando sobre la
 * foto del hero, abajo a la derecha (`HomeHero`).
 *
 * Tarjeta de papel (blanca en los dos temas, tokens `paper` fijos) sobre la
 * foto oscura: es lo único claro del hero, así que es lo primero que se lee
 * después del saludo, sin depender de cómo caiga el degradado. Antes era una
 * nota gris en cursiva de 14px al lado del saludo y pasaba de largo; ahora va
 * en 18px, peso medio, tinta sobre blanco (16:1).
 *
 * `--shadow-lg`: la sombra marca que la tarjeta está por encima de la foto,
 * no pegada a ella. Es el único elemento elevado del hero.
 *
 * Se omite por completo si no hay frase (CMS sin sembrar o caído), igual que
 * el resto de bloques de la home: el saludo queda solo sobre la foto.
 */
export function NotaMotivacional({
  frase,
}: {
  frase: FraseMotivacional | null
}) {
  if (!frase) return null

  return (
    <figure className="flex w-full shrink-0 items-start gap-3 rounded-[var(--jdh-radius-md)] bg-[var(--color-paper)] p-5 text-[var(--color-on-paper)] shadow-[var(--shadow-lg)] sm:max-w-sm">
      <Quote aria-hidden className="mt-0.5 size-6 shrink-0" />
      <blockquote className="text-base leading-snug font-medium text-balance sm:text-lg">
        {frase.texto}
      </blockquote>
    </figure>
  )
}
