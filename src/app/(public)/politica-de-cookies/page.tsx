import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { LightThemeLock } from "@/intranet/components/auth/light-theme-lock"
import { siteConfig } from "@/intranet/config/site"

export const metadata: Metadata = { title: "Política de cookies" }

/*
 * What the platform keeps in the browser, cookie by cookie. Shown by what it
 * does and how long it lasts; the technical names stay here, for whoever
 * keeps this page in sync with the API (`app/core/config.py`) and this app:
 *
 *   Sesión                         internal_platform_access
 *   Renovación de la sesión        internal_platform_refresh
 *   Inicio de sesión con Microsoft internal_platform_oidc_state
 *   Revisión del perfil            jdh_perfil_revisado
 *   Vista comercial                internal_platform_view
 *
 * When one is added or changes, this list changes with it.
 */
const COOKIES: { title: string; purpose: string; lasts: string }[] = [
  {
    title: "Sesión",
    purpose: "Le dice a la plataforma quién eres en cada consulta.",
    lasts: "1 hora",
  },
  {
    title: "Renovación de la sesión",
    purpose: "Renueva la sesión sin pedirte entrar de nuevo cada hora.",
    lasts: "30 días, o hasta que cierres sesión",
  },
  {
    title: "Inicio de sesión con Microsoft",
    purpose: "Protege el paso por tu cuenta de Microsoft mientras inicias sesión.",
    lasts: "10 minutos",
  },
  {
    title: "Revisión del perfil",
    purpose: "Recuerda que ya se revisó si a tu perfil le faltan datos.",
    lasts: "Hasta cerrar el navegador",
  },
  {
    title: "Vista comercial",
    purpose: "Solo para BI y administración: recuerda la persona de Comercial con la que estás viendo la plataforma.",
    lasts: "8 horas, o hasta que salgas de la vista o cierres sesión",
  },
]

/**
 * The cookie policy as a page of its own (2026-12-11), not a column inside the
 * sign-in screen: a white top bar with the «pipol | JDH» lockup and the way
 * back, then the policy in a reading column. Public, no session needed, and
 * always light like the sign-in screen it hangs from (`LightThemeLock` and the
 * root layout's theme script). Centrale throughout; secondary text is
 * `--color-text-secondary` (neutral-700), not `muted-foreground` (3.17:1).
 * `/login/cookies` redirects here (`next.config.ts`).
 */
export default function CookiesPolicyPage() {
  return (
    <div className="intranet-shell min-h-svh bg-background text-foreground antialiased">
      <LightThemeLock />

      <header className="border-b border-border">
        <div className="mx-auto flex h-[72px] w-full max-w-3xl items-center justify-between gap-4 px-6">
          <Link href="/login" className="shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- an SVG at its own size */}
            <img
              src="/logos/pipol-jdh-footer.svg"
              alt="PIPOL, de Juan D. Hoyos Distribuciones"
              width={134}
              height={40}
            />
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-[var(--color-text-secondary)] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-12 px-6 pt-12 pb-20 text-base">
        <header className="flex flex-col gap-3">
          <p className="w-fit border-b-2 border-[var(--color-tertiary)] pb-1 text-sm font-medium text-[var(--color-text-secondary)]">
            {siteConfig.description}
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Política de cookies</h1>
          <p className="max-w-[65ch] text-[var(--color-text-secondary)]">
            {siteConfig.name} usa solo las cookies que necesita para que inicies sesión y la sesión siga
            abierta. No usa cookies de publicidad ni de analítica, y no comparte estos datos con terceros.
          </p>
        </header>

        <section aria-labelledby="cookies-list" className="flex flex-col gap-4">
          <h2 id="cookies-list" className="text-xl font-bold tracking-tight">
            Las cookies de la plataforma
          </h2>
          <dl className="flex flex-col border-y border-border">
            {COOKIES.map((cookie) => (
              <div
                key={cookie.title}
                // Fixed column widths so the three columns line up row to row.
                className="grid gap-1 border-b border-border py-4 last:border-b-0 sm:grid-cols-[11rem_minmax(0,1fr)_10rem] sm:gap-6"
              >
                <dt className="font-bold">{cookie.title}</dt>
                <dd className="text-[var(--color-text-secondary)]">{cookie.purpose}</dd>
                <dd className="text-sm text-[var(--color-text-secondary)]">
                  <span className="sr-only">Duración: </span>
                  {cookie.lasts}
                </dd>
              </div>
            ))}
          </dl>
          <p className="max-w-[65ch] text-[var(--color-text-secondary)]">
            Son necesarias: sin ellas no se puede entrar. Las de sesión no se leen desde el navegador, solo
            las recibe el servidor.
          </p>
        </section>

        <section aria-labelledby="cookies-microsoft" className="flex flex-col gap-3">
          <h2 id="cookies-microsoft" className="text-xl font-bold tracking-tight">
            Cuenta de Microsoft
          </h2>
          <p className="max-w-[65ch] text-[var(--color-text-secondary)]">
            Al iniciar sesión pasas por la página de Microsoft, que guarda sus propias cookies según su
            declaración de privacidad.
          </p>
        </section>

        <section aria-labelledby="cookies-preferences" className="flex flex-col gap-3">
          <h2 id="cookies-preferences" className="text-xl font-bold tracking-tight">
            Preferencias en tu navegador
          </h2>
          <p className="max-w-[65ch] text-[var(--color-text-secondary)]">
            Algunas preferencias se guardan solo en este navegador, no son cookies y no salen de tu equipo:
            el tema claro u oscuro, las notas rápidas, el ancho de las columnas, los filtros que eliges ver
            en el cotizador y los paneles que dejas plegados. Si borras los datos del sitio, vuelven a como
            venían.
          </p>
        </section>

        <section aria-labelledby="cookies-control" className="flex flex-col gap-3">
          <h2 id="cookies-control" className="text-xl font-bold tracking-tight">
            Cómo borrarlas
          </h2>
          <p className="max-w-[65ch] text-[var(--color-text-secondary)]">
            Cerrar sesión borra las cookies de sesión. También puedes borrarlas desde la configuración de
            tu navegador; la próxima vez tendrás que iniciar sesión de nuevo. Si tienes preguntas, escribe
            a la mesa de ayuda de TI.
          </p>
        </section>
      </main>
    </div>
  )
}
