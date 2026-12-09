import type { FraseMotivacional } from "../types"

/**
 * La frase motivacional del pool (`getFraseMotivacional`), abajo a la derecha
 * del hero (`HomeHero`), frente al saludo.
 *
 * Solo texto: las comillas tipográficas dicen que es una cita, así que no
 * lleva ícono ni tarjeta (la versión con tarjeta blanca e ícono de comillas
 * pesaba más que el saludo). La destacan el tamaño (hasta 20px), el blanco
 * pleno sobre el degradado ink del pie del hero (≥ 7:1) y que es lo único
 * alineado a la derecha.
 *
 * Se omite por completo si no hay frase (CMS sin sembrar o caído), igual que
 * el resto de bloques de la home: el saludo queda solo en el pie del hero.
 */
export function NotaMotivacional({
  frase,
}: {
  frase: FraseMotivacional | null
}) {
  if (!frase) return null

  return (
    <figure className="max-w-sm lg:text-right">
      <blockquote className="text-lg leading-snug font-medium text-balance text-[var(--color-on-ink)] sm:text-xl">
        “{frase.texto}”
      </blockquote>
    </figure>
  )
}
