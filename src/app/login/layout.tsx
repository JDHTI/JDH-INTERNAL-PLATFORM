import { AuthShowcase } from "@/intranet/components/auth/auth-showcase"
import { LightThemeLock } from "@/intranet/components/auth/light-theme-lock"

/**
 * The intranet's sign-in screen, for the whole platform. Split screen: the
 * showcase panel (JDH's own operation, ink) takes 60% on the left, the form
 * column 40% on the right. No app chrome. Accounts come from the Entra ID
 * tenant, so there is no sign-up.
 *
 * Top right of the form column: the footer's «pipol | JDH» lockup, the
 * intranet signed by the company (2026-12-11). It replaces the JDH lockup
 * that sat above the form; the PIPOL wordmark itself opens the showcase.
 *
 * Always light (`LightThemeLock` and the root layout's theme script): the
 * door to the intranet looks the same for everyone, whatever theme they use
 * inside.
 *
 * Below `lg` the grid collapses to plain column flow: the showcase becomes a
 * short banner on top and the form column takes the rest of the viewport.
 */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="intranet-shell flex min-h-svh flex-col bg-background text-foreground antialiased lg:grid lg:grid-cols-[3fr_2fr]">
      <LightThemeLock />
      <AuthShowcase />

      <div className="relative flex flex-1 flex-col items-center justify-center bg-background px-6 pt-24 pb-12 lg:py-12">
        {/* eslint-disable-next-line @next/next/no-img-element -- an SVG at its own size */}
        <img
          src="/logos/pipol-jdh-footer.svg"
          alt="PIPOL, de Juan D. Hoyos Distribuciones"
          width={147}
          height={44}
          className="absolute top-6 right-6 lg:top-10 lg:right-10"
        />
        <div className="flex w-full max-w-sm flex-col gap-10">{children}</div>
      </div>
    </div>
  )
}
