import { PipolLogo } from "@/intranet/components/common/pipol-logo"

/** Route-level loading state: the PIPOL logo, gently pulsing (CSS only). */
export default function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <PipolLogo
        tone="auto"
        height={48}
        alt="Cargando"
        className="motion-safe:animate-pulse"
      />
    </div>
  )
}
