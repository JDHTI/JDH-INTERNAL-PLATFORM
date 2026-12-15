import { CumpleanosSemana, NuevosIngresos } from "@/intranet/modules/directorio"
import type { Empleado, EmpleadoDetalle } from "@/intranet/modules/directorio"
import { NoticiaDestacada, NoticiasRecientes } from "@/intranet/modules/noticias"
import type { Noticia } from "@/intranet/modules/noticias"

import type {
  ContenidoSemanal as ContenidoSemanalData,
  FraseMotivacional,
  Quinquenio,
} from "../types"
import { hoy as hoyEnColombia } from "../inicio.config"
import { ContenidoSemanal } from "./contenido-semanal"
import { HomeGreeting } from "./home-greeting"
import { HomeHero } from "./home-hero"
import { QuinqueniosCarousel } from "./quinquenios-carousel"

interface HomeViewProps {
  /** Nombre completo del usuario tal como lo entrega Entra ID. */
  nombreUsuario: string
  /** Instante del render en ISO — `HomeGreeting`/`HomeDate` formatean a partir de aquí. */
  nowIso: string
  noticiaDestacada: Noticia | null
  contenidoSemanal: ContenidoSemanalData | null
  fraseMotivacional: FraseMotivacional | null
  cumpleanos: Empleado[]
  /** Las últimas publicaciones (`NOTICIAS_RECIENTES_LIMIT`), destacada incluida. */
  noticiasRecientes: Noticia[]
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
 * 1. Hero full-bleed con el saludo y la frase motivacional sobre dos banners
 *    que se turnan (ver `HomeHero`).
 * 2. Rótulo «Todo lo que pasa en JDH» y, debajo, la noticia destacada (la
 *    "Fijada" en el CMS), a ancho completo.
 * 3. Contenido semanal (2/3) + columna derecha (1/3): cumpleaños de la
 *    semana, carrusel de quinquenios y nuevos integrantes, en un `flex`
 *    vertical.
 * 4. «Lo más reciente de JDH», a ancho completo: las últimas publicaciones
 *    en filas, réplica de la portada del blog (ver `NoticiasRecientes`).
 *
 * Nota sobre el catálogo de módulos: la home ya no lo lista. La navegación de
 * módulos vive en el header/mega menú (que sigue derivándose del registro con
 * `modules.visibleTo`), y repetirla aquí competía con el contenido editorial
 * que este diseño pone al frente.
 */
export function HomeView({
  nombreUsuario,
  nowIso,
  noticiaDestacada,
  contenidoSemanal,
  fraseMotivacional,
  cumpleanos,
  noticiasRecientes,
  nuevosIngresos,
  quinquenios,
}: HomeViewProps) {
  // Fecha de Colombia del mismo instante que el saludo (`nowIso`).
  const hoy = hoyEnColombia(new Date(nowIso))

  return (
    // `--home-card-h`: el alto de la casilla de cumpleaños, el 16:9 de un
    // tercio del ancho, con piso de 280px para que quepan tres cumpleaños sin
    // desplazar. Era la medida de la fila de tres casillas (video / noticia /
    // cumpleaños) que se quitó el 2026-12-10; el hero la sigue usando para
    // calcular su alto, que quedó como estaba.
    <div className="space-y-8 [--home-card-h:max(280px,calc((100vw_-_48px)*9/16))] sm:[--home-card-h:max(280px,calc((100vw_-_64px)/2*9/16))] lg:[--home-card-h:max(280px,calc((min(100vw,var(--container-wide))_-_80px)/3*9/16))]">
      {/* `-mt-8` anula el `py-8` del <main>: el hero arranca pegado al menú,
          sin una franja de papel entre el chrome negro y la foto.

          Lo que sigue al hero es el titular, a 32px (`space-y-8`). El alto de
          `HomeHero` cuenta con ese espacio (ver los 258px que resta allí):
          si cambia, hay que cambiar ese número. */}
      <div className="-mt-8">
        <HomeHero>
          <HomeGreeting
            nombreUsuario={nombreUsuario}
            nowIso={nowIso}
            frase={fraseMotivacional}
          />
        </HomeHero>
      </div>

      {/* El titular de la intranet abre el contenido editorial: título de
          sección con su bajada, un escalón por debajo del saludo del hero
          (text-2xl contra text-4xl), que sigue siendo el título de la
          página. Debajo, la noticia destacada (2026-12-10: sin el video ni
          la noticia rotando que iban aquí). */}
      <section aria-labelledby="home-titular" className="space-y-8">
        <div className="space-y-1">
          <h2 id="home-titular" className="text-2xl font-bold tracking-tight text-balance">
            Todo lo que pasa en JDH, en un solo lugar
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)] sm:text-base">
            Noticias y comunicados de las siete sedes, reunidos en una sola
            plataforma.
          </p>
        </div>
        {/* Desde `lg:` mide justo lo que queda de la primera pantalla bajo
            el hero y el titular, ni más ni menos: con las mismas cuentas de
            `HomeHero` (258px de chrome, aires y titular), es `--home-card-h`,
            o `100svh − 498px` cuando el hero está en su mínimo de 240px. Alto
            fijo y no mínimo: con un título largo la tarjeta crecía y se salía
            de la pantalla; el título y el resumen se cortan a dos líneas.

            Con piso de 300px, lo que piden dos líneas de título, dos de
            resumen, los datos y el botón: en un portátil de pantalla baja
            (~600px útiles) `100svh − 498px` daba ~100px, y la tarjeta quedaba
            en una franja con el contenido recortado. Ahí la primera pantalla
            ya no termina en la tarjeta: se desplaza un poco. */}
        <NoticiaDestacada
          noticia={noticiaDestacada}
          className="lg:h-[max(300px,min(var(--home-card-h),calc(100svh_-_498px)))] lg:overflow-hidden"
        />
      </section>

      {/* Contenido semanal (2 de 3 columnas) + columna derecha (1 de 3).
          `items-start` a propósito: cada columna toma su alto natural.

          Grilla de 3 columnas con `gap-x-4` (no `[2fr_1fr]` + `gap-6`): los
          tercios con 16px entre ellos son la medida del resto de la home.
          Si `ContenidoSemanal` devuelve `null`, su wrapper se oculta
          (`empty:hidden`, para no sumar un `gap` vacío en mobile) y la columna
          derecha sigue en su tercio gracias a `lg:col-start-3`. */}
      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-x-4">
        <div className="empty:hidden lg:col-span-2">
          <ContenidoSemanal contenido={contenidoSemanal} />
        </div>
        {/* Columna derecha: los cumpleaños de la semana (antes la tercera
            casilla de la fila del video), los quinquenios y los nuevos
            integrantes, uno debajo del otro junto al contenido semanal. */}
        <div className="flex flex-col gap-8 lg:col-start-3">
          <CumpleanosSemana
            hoy={hoy}
            cumpleanos={cumpleanos}
            className="h-[var(--home-card-h)]"
          />
          <QuinqueniosCarousel quinquenios={quinquenios} />
          <NuevosIngresos empleados={nuevosIngresos} />
        </div>
      </div>

      <NoticiasRecientes noticias={noticiasRecientes} />
    </div>
  )
}
