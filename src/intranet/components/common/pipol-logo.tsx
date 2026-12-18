import { cn } from "@/intranet/lib/utils"

/**
 * PIPOL, el nombre de la intranet (2026-12-09). Wordmark con la «o» y el arco
 * en azul #28568C formando una persona. Dos archivos en `public/logos/`, los
 * SVG que entregó diseño tal cual:
 *
 * - `pipol.svg` («LOGO PIPOL»): letras ink, para fondos claros.
 * - `pipol-white.svg` («LOGO PIPOL BLANCO»): letras blancas con la «o» y el
 *   arco en azul, para superficies oscuras (la vitrina del login).
 * - `pipol-negativo.svg` («LOGO PIPOL NEGATIVO», 2026-12-17): todo en blanco,
 *   sin el azul. Es el del header de la intranet.
 *
 * `tone` igual que `Logo` de JDH: `white`/`negative`/`color` fijos, `auto` sigue el
 * fondo de la página (color en claro, blanco en oscuro) y `auto-inverse` es
 * para superficies que se invierten contra el tema (el footer: ink en claro,
 * papel en oscuro). El cambio es solo CSS (`dark:`), sin estado.
 *
 * `<img>` plano y no `next/image`: es un SVG vectorial de 2 KB, no hay nada
 * que optimizar, y `next/image` rechaza SVG sin `dangerouslyAllowSVG`.
 */
const RATIO = 1251.21 / 515.31

export type PipolLogoTone =
  | "white"
  | "negative"
  | "color"
  | "auto"
  | "auto-inverse"

const FIXED_SRC = {
  white: "/logos/pipol-white.svg",
  negative: "/logos/pipol-negativo.svg",
  color: "/logos/pipol.svg",
} as const

export function PipolLogo({
  tone = "color",
  height = 32,
  className,
  alt = "PIPOL",
}: {
  tone?: PipolLogoTone
  height?: number
  className?: string
  alt?: string
}) {
  const width = Math.round(height * RATIO)
  const img = (src: string, extra?: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={cn("shrink-0", extra, className)}
    />
  )

  if (tone === "auto" || tone === "auto-inverse") {
    const [inLight, inDark] =
      tone === "auto"
        ? ["/logos/pipol.svg", "/logos/pipol-white.svg"]
        : ["/logos/pipol-white.svg", "/logos/pipol.svg"]
    return (
      <>
        {img(inLight, "dark:hidden")}
        {img(inDark, "hidden dark:block")}
      </>
    )
  }
  return img(FIXED_SRC[tone])
}
