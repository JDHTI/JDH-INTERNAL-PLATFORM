import type { CalendarioDia } from "@/intranet/lib/date"
import { Carousel, CarouselContent, CarouselItem } from "@/intranet/components/ui/carousel"
import type { Empleado } from "@/intranet/modules/directorio"
import { CumpleanosMiniCalendario } from "@/intranet/modules/directorio"
import type { Noticia } from "@/intranet/modules/noticias"
import { NoticiasMiniSlider } from "@/intranet/modules/noticias"

import { HomeVideoSlide } from "./home-video-slide"

interface HomeSliderProps {
  noticias: Noticia[]
  cumpleanos: Empleado[]
  /** "YYYY-MM" del mes mostrado en el calendario. */
  mes: string
  /** Grilla del mes, computada en `home-view.tsx` (`buildCalendarGrid`). */
  dias: CalendarioDia[]
}

/**
 * The home's row of three: company video / latest news rotating / the
 * month's birthday calendar. Server Component: `Carousel` brings its own
 * client boundary.
 *
 * The three cards measure the same, `--home-card-h` (defined on `HomeView`,
 * which also sizes the hero with it): the 16:9 height of one card's width, so
 * the video fills its card with no black bands, with a floor of 280px so the
 * calendar keeps six readable rows.
 *
 * No autoplay on the outer row: the three are different widgets, not a list
 * to cycle. The news card rotates on its own (`NoticiasMiniSlider`).
 */
export function HomeSlider({ noticias, cumpleanos, mes, dias }: HomeSliderProps) {
  return (
    <Carousel data-lenis-prevent-horizontal tabIndex={0} opts={{ align: "start", loop: false }}>
      <CarouselContent>
        <CarouselItem className="sm:basis-1/2 lg:basis-1/3">
          <HomeVideoSlide className="h-[var(--home-card-h)]" />
        </CarouselItem>
        <CarouselItem className="sm:basis-1/2 lg:basis-1/3">
          <NoticiasMiniSlider noticias={noticias} cardClassName="h-[var(--home-card-h)]" />
        </CarouselItem>
        <CarouselItem className="sm:basis-1/2 lg:basis-1/3">
          <CumpleanosMiniCalendario
            mes={mes}
            dias={dias}
            cumpleanos={cumpleanos}
            className="h-[var(--home-card-h)]"
          />
        </CarouselItem>
      </CarouselContent>
    </Carousel>
  )
}
