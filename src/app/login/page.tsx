import Link from "next/link"
import { AlertCircle } from "lucide-react"

import { SignInButton } from "@/intranet/components/auth/sign-in-button"
import { Stagger, StaggerItem } from "@/intranet/components/motion/stagger"
import { Alert, AlertDescription } from "@/intranet/components/ui/alert"
import { siteConfig } from "@/intranet/config/site"

export const metadata = { title: "Iniciar sesión" }

/**
 * The sign-in form. Everything in Centrale: the mono uppercase labels
 * («ACCESO», the copyright line) are gone. Secondary text is
 * `--color-text-secondary` (neutral-700), not `muted-foreground`, whose
 * neutral-500 is 3.17:1 on white. The screen is always light (`LoginLayout`).
 *
 * It opens with the intranet's description (the one under the lockup in the
 * footer), now that the showcase no longer says «Intranet corporativa». The
 * tertiary blue marks the rule under that line and the cookie policy link
 * (7.5:1 on white). The button turns blue on hover like every primary.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  const year = new Date().getFullYear()

  return (
    // `h2`, not `h1`: the showcase panel's headline is the page's single `h1`.
    <Stagger staggerDelay={0.08} className="flex flex-col gap-8">
      <StaggerItem className="flex flex-col gap-2">
        <p className="w-fit border-b-2 border-[var(--color-tertiary)] pb-1 text-sm font-medium text-[var(--color-text-secondary)]">
          {siteConfig.description}
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          Iniciar sesión
        </h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Ingresa con tu cuenta corporativa de Microsoft.
        </p>
      </StaggerItem>

      {params.error ? (
        <StaggerItem>
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>
              No fue posible iniciar sesión. Verifica que estás usando tu cuenta
              corporativa de Microsoft; si el problema continúa, contacta a la
              mesa de ayuda.
            </AlertDescription>
          </Alert>
        </StaggerItem>
      ) : null}

      <StaggerItem className="flex flex-col gap-3">
        <SignInButton />
        {/* Only the cookies the session needs, so a notice at the door, not a consent banner. */}
        <p className="text-xs text-[var(--color-text-secondary)]">
          Al iniciar sesión aceptas las cookies necesarias para mantener tu sesión abierta.{" "}
          <Link
            href="/politica-de-cookies"
            className="font-medium text-[var(--color-tertiary)] underline underline-offset-2"
          >
            Ver la política de cookies
          </Link>
        </p>
      </StaggerItem>

      <StaggerItem className="flex flex-col gap-4 border-t border-border pt-6">
        <p className="text-xs text-[var(--color-text-secondary)]">
          El acceso es exclusivo para colaboradores con cuenta corporativa. Si
          no puedes ingresar, contacta a la mesa de ayuda de TI.
        </p>
        <p className="text-xs text-[var(--color-text-secondary)]">
          © {year} {siteConfig.companyLegal} · {siteConfig.name} {siteConfig.version}
        </p>
      </StaggerItem>
    </Stagger>
  )
}
