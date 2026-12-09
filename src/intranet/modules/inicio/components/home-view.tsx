import { buildCalendarGrid, currentMesId } from "@/intranet/lib/date"
import { NuevosIngresos } from "@/intranet/modules/directorio"
import type { Empleado, EmpleadoDetalle } from "@/intranet/modules/directorio"
import { ComunicadoDestacado } from "@/intranet/modules/noticias"
import type { Noticia } from "@/intranet/modules/noticias"

import type {
  ContenidoSemanal as ContenidoSemanalData,
  FraseMotivacional,
  Quinquenio,
} from "../types"
import { ContenidoSemanal } from "./contenido-semanal"
import { HomeHero } from "./home-hero"
import { HomeSlider } from "./home-slider"
import { QuinqueniosCarousel } from "./quinquenios-carousel"

interface HomeViewProps {
  /** Nombre completo del usuario tal como lo entrega Entra ID. */
  nombreUsuario: string
  /** Instante del render en ISO — `HomeGreeting`/`HomeDate` formatean a partir de aquí. */
  nowIso: string
  comunicadoDestacado: Noticia | null
  contenidoSemanal: ContenidoSemanalData | null
  fraseMotivacional: FraseMotivacional | null
  cumpleanos: Empleado[]
  noticias: Noticia[]
  nuevosIngresos: EmpleadoDetalle[]
  quinquenios: Quinquenio[]
}

/**
 * Vista de la home (`/`). Server Component: recibe todo ya resuelto desde
 * `page.tsx` y solo compone. Cada bloque se degrada solo cuando su fuente no
 * tiene datos (devuelve `null` o un `EmptyState`), así que la página nunca
 * queda a medio renderizar por un CMS caído o un directorio sin sincronizar.
 *
 * Los bloques vienen de sus módulos dueños a través de sus barrels públicos
 * (`@/modules/directorio`, `@/modules/eventos`, `@/modules/noticias`); el
 * contenido semanal y la frase motivacional son los únicos bloques que este
 * módulo sirve directamente (`../server/queries.ts`, ver
 * `.claude/ARCHITECTURE.md` 2026-07-30).
 *
 * Orden de la página, de arriba a abajo:
 * 1. Hero full-bleed con el saludo y la frase motivacional flotando sobre la
 *    foto (ver `HomeHero`).
 * 2. Respiro de papel bajo el hero (el `pb-*` de su envoltorio, más abajo).
 * 3. Comunicado destacado — fila propia, ancho completo.
 * 4. Rótulo «Todo lo que pasa en JDH» + fila de 3 casillas del mismo alto
 *    (video / noticia rotando sola / calendario de cumpleaños del mes), ver
 *    `HomeSlider`. Hero, rótulo y casillas llenan juntos la primera pantalla.
 * 5. Contenido semanal (2/3) + columna derecha (1/3): carrusel de
 *    quinquenios encima de próximos eventos — dos widgets propios, no un
 *    único bloque, así que la columna es un `flex` vertical en vez de un
 *    ítem más del grid exterior.
 * 6. Nuevos integrantes — slider de 3 (1 en mobile), no una grilla.
 *
 * Nota sobre el catálogo de módulos: la home ya no lo lista. La navegación de
 * módulos vive en el header/mega menú (que sigue derivándose del registro con
 * `modules.visibleTo`), y repetirla aquí competía con el contenido editorial
 * que este diseño pone al frente.
 */
export function HomeView({
  nombreUsuario,
  nowIso,
  comunicadoDestacado,
  contenidoSemanal,
  fraseMotivacional,
  cumpleanos,
  noticias,
  nuevosIngresos,
  quinquenios,
}: HomeViewProps) {
  const mes = currentMesId()
  const dias = buildCalendarGrid(mes)

  return (
    // `--home-card-h`: el alto de las tres casillas de `HomeSlider`, el 16:9
    // del ancho de una (así el video llena la suya sin franjas negras), con
    // piso de 280px para que el calendario conserve sus seis filas. El ancho
    // sale del layout: el <main> mide `min(100vw, --container-wide)` menos
    // 48px de padding, y el carrusel deja 16px entre casillas (3 por fila
    // desde `lg:`, 2 desde `sm:`, 1 debajo). Se define aquí y no en el
    // slider porque el hero también lo usa para calcular su alto.
    <div className="space-y-8 [--home-card-h:max(280px,calc((100vw_-_48px)*9/16))] sm:[--home-card-h:max(280px,calc((100vw_-_64px)/2*9/16))] lg:[--home-card-h:max(280px,calc((min(100vw,var(--container-wide))_-_80px)/3*9/16))]">
      {/* `-mt-8` anula el `py-8` del <main>: el hero arranca pegado al menú,
          sin una franja de papel entre el chrome negro y la foto.

          El hero cierra en ink (su degradado) y el comunicado destacado ES
          ink (`JdhCard variant="inverse"`): pegados por el `space-y-8` del
          contenedor, los dos bloques oscuros se leen como una sola mancha
          full-bleed. Este respiro suma al `space-y-8` del contenedor 40px en
          mobile y 48px desde `lg:`: la franja de papel que separa las dos
          manchas. Era 64/96px hasta 2026-12-09, pero sin comunicado lo que
          sigue al hero es el titular de la sección de abajo, y con tanto aire
          el titular quedaba suelto, más lejos del hero que de lo que titula.
          El alto de `HomeHero` cuenta con este `pb-*` (ver los 226px que resta
          allí): si cambia, hay que cambiar ese número.

          Va como padding de un envoltorio, no como `mb-*` del hero: los
          márgenes verticales de hermanos en flujo colapsan, así que un margen
          se comería contra el `margin-top` que pone `space-y-8` y no
          cambiaría nada. Tampoco como padding del propio `<section>`, que
          estiraría la imagen (`fill` + `overflow-hidden`). */}
      <div className="-mt-8 pb-2 lg:pb-4">
        <HomeHero
          nombreUsuario={nombreUsuario}
          nowIso={nowIso}
          frase={fraseMotivacional}
        />
      </div>

      <ComunicadoDestacado noticia={comunicadoDestacado} />

      {/* El titular de la intranet abre el bloque del video, las noticias y
          los cumpleaños. Es un rótulo de sección de una línea, no un segundo
          titular grande: el saludo del hero ya es el título de la página, y
          dos titulares seguidos se comían ~150px antes de las tarjetas. */}
      <section aria-labelledby="home-titular" className="space-y-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="home-titular" className="text-lg font-bold tracking-tight">
            Todo lo que pasa en JDH, en un solo lugar
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Noticias y comunicados de las siete sedes, reunidos en una sola
            plataforma.
          </p>
        </div>
        <HomeSlider noticias={noticias} cumpleanos={cumpleanos} mes={mes} dias={dias} />
      </section>

      {/* Contenido semanal (2 de 3 columnas) + próximos eventos (1 de 3).
          `items-start` a propósito: sin comunicado/cumpleaños compartiendo
          alto como en la fila anterior, no hay un criterio de "igualar altos"
          que justifique el stretch por defecto de CSS Grid — cada columna
          toma su alto natural. Cumpleaños ya no va aquí — vive en el slide 3
          del slider de arriba (`HomeSlider` → `CumpleanosMiniCalendario`),
          que además suma navegación de mes y resalta la semana actual.

          Grilla de 3 columnas con `gap-x-4` (no `[2fr_1fr]` + `gap-6`) para
          calzar con las casillas del slider de arriba, que son tercios con
          16px entre ellas (`CarouselItem` → `pl-4`): así la imagen del
          contenido semanal termina justo donde termina la segunda casilla y
          la columna derecha arranca donde arranca el calendario. Un `2fr_1fr`
          reparte el ancho descontando un solo hueco y deja la columna
          izquierda ~11px más corta que las dos casillas de arriba. Si
          `ContenidoSemanal` devuelve `null`, su wrapper se oculta
          (`empty:hidden`, para no sumar un `gap` vacío en mobile) y la columna
          derecha sigue en su tercio gracias a `lg:col-start-3`. */}
      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-x-4">
        <div className="empty:hidden lg:col-span-2">
          <ContenidoSemanal contenido={contenidoSemanal} />
        </div>
        <div className="flex flex-col gap-6 lg:col-start-3">
          <QuinqueniosCarousel quinquenios={quinquenios} />
        </div>
      </div>

      <NuevosIngresos empleados={nuevosIngresos} />
    </div>
  )
}
