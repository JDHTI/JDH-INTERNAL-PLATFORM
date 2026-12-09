import { TIME_ZONE } from "../inicio.config"

const formatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

/**
 * Día y fecha de hoy en Colombia, bajo el saludo de la home — sin hora: la
 * home no necesita ser un reloj, solo situar el día.
 *
 * Texto normal con la inicial en mayúscula («Miércoles, 9 de diciembre de
 * 2026»), no la mono en versalitas de antes: en 12px, espaciada y en
 * mayúsculas costaba leerla, y su gris (`muted-foreground`, neutral-500) no
 * llegaba a 4.5:1. Va en on-ink-muted sobre el degradado ink del hero:
 * 7.6:1 contra ink sólido, y el degradado en esa franja está al 85–90%.
 *
 * Server Component (ya no lleva intervalo ni estado): la página raíz es
 * dinámica (`requireUser()` la fuerza a `ƒ`), así que se re-renderiza en cada
 * request y la fecha nunca queda vieja. Sigue recibiendo `nowIso` desde
 * `page.tsx` en vez de leer `new Date()` aquí, para que exista un único punto
 * de "ahora" en toda la vista.
 */
export function HomeDate({ nowIso }: { nowIso: string }) {
  const instante = Date.parse(nowIso)

  return (
    <p className="text-sm text-[var(--color-on-ink-muted)] first-letter:uppercase sm:text-base">
      <time dateTime={new Date(instante).toISOString()}>
        {formatter.format(instante)}
      </time>
    </p>
  )
}
