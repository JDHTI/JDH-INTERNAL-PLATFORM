import { cn } from "@/intranet/lib/utils"

import { HOME_VIDEO_POSTER, HOME_VIDEO_SRC, resolveHomeVideo } from "../inicio.config"

/**
 * Slide 1 del slider de la home: video corporativo. Server Component. Si
 * `HOME_VIDEO_SRC` resuelve a un link de YouTube/Vimeo (`resolveHomeVideo`),
 * se embebe en un `<iframe>` con autoplay; si es un archivo propio, se sirve
 * con el `<video>` nativo, también en autoplay. En ambos casos arranca
 * silenciado — es la única forma en que los navegadores permiten autoplay,
 * no hay manera de evitarlo — y el usuario reactiva el audio desde los
 * controles.
 *
 * El alto lo pone `HomeSlider` (`className`, el 16:9 del ancho de la
 * casilla): el video va dentro de un marco 16:9 centrado, así que llena la
 * casilla sin franjas negras. Antes la casilla medía 440px fijos y un video
 * de YouTube de 16:9 en una columna de ~450px dejaba ~90px de negro arriba y
 * abajo, que se leían como una imagen mal recortada. Si la casilla queda más
 * alta que 16:9 (el piso de 240px en pantallas angostas), el sobrante es el
 * fondo ink de la tarjeta, repartido arriba y abajo.
 */
export function HomeVideoSlide({ className }: { className?: string }) {
  const video = resolveHomeVideo(HOME_VIDEO_SRC)

  return (
    <div
      className={cn(
        "flex items-center overflow-hidden rounded-[var(--jdh-radius-md)] bg-[var(--color-ink)]",
        className
      )}
    >
      {video.kind === "iframe" ? (
        <iframe
          src={video.embedUrl}
          title={video.title}
          className="aspect-video w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <video
          autoPlay
          muted
          controls
          playsInline
          poster={HOME_VIDEO_POSTER}
          className="aspect-video w-full object-cover"
        >
          <source src={video.src} />
        </video>
      )}
    </div>
  )
}
