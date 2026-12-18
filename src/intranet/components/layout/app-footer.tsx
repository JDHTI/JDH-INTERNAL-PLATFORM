import { footerConfig } from "@/intranet/config/footer.config"
import { siteConfig } from "@/intranet/config/site"

/**
 * Site footer (DESIGN.md §4.2) — brand + link columns + sedes, and a legal bar.
 * The footer is always the inverse of the page background: black ink chrome in
 * light, fixed white "paper" chrome with black text/logo in dark (otherwise it
 * would blend into the dark background). Server Component: its config carries
 * no icons, so nothing crosses the RSC boundary; the inversion is pure `dark:`
 * CSS. Institutional/support links are plain `<a>` until their pages exist.
 */
export function AppFooter() {
  const year = new Date().getFullYear()

  return (
    <footer className="bg-[var(--color-ink)] text-[var(--color-on-ink)] dark:border-t dark:border-[var(--color-paper-border)] dark:bg-[var(--color-paper)] dark:text-[var(--color-on-paper)]">
      <div className="mx-auto grid w-full max-w-[var(--container-wide)] gap-12 px-6 pt-16 pb-8 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          {/* El lockup de diseño «pipol | JDH» (`public/logos/pipol-jdh-
              footer*.svg`, 2026-12-09): el nombre de la intranet firmado por
              la compañía, para que se lea como un producto interno de JDH.
              Reemplaza al «PIPOL × Juan D. Hoyos» armado con dos logos. Como
              el footer se invierte con el tema, va la versión blanca sobre
              ink (tema claro) y la original sobre papel (oscuro); la blanca
              es la misma pieza con el ink cambiado por blanco. Proporción
              3,33:1; 60 px de alto desde el 2026-12-17 (antes 44), para que
              la firma pese más que las columnas de enlaces. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/pipol-jdh-footer-white.svg"
            alt="PIPOL, de Juan D. Hoyos Distribuciones"
            width={200}
            height={60}
            className="dark:hidden"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/pipol-jdh-footer.svg"
            alt="PIPOL, de Juan D. Hoyos Distribuciones"
            width={200}
            height={60}
            className="hidden dark:block"
          />
          {/* Bold, 18 px y en el color de texto pleno, no el atenuado: es la
              línea que acompaña al lockup. El atenuado del tema oscuro
              (#919189 sobre blanco) daba 3,17:1 y no pasaba AA a este tamaño;
              el pleno da 16,88:1 en los dos temas. */}
          <p className="max-w-[40ch] text-lg font-bold text-[var(--color-on-ink)] dark:text-[var(--color-on-paper)]">
            {siteConfig.description}
          </p>
        </div>

        {footerConfig.columns.map((column) => (
          <div key={column.title}>
            <p className="mb-4 font-mono text-xs tracking-[0.08em] text-[var(--color-on-ink-muted)] uppercase dark:text-[var(--color-on-paper-muted)]">
              {column.title}
            </p>
            <ul className="space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm text-[var(--color-on-ink)] transition-colors hover:text-[var(--color-on-ink-muted)] dark:text-[var(--color-on-paper)] dark:hover:text-[var(--color-on-paper-muted)]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {footerConfig.showSedes ? (
          <div>
            <p className="mb-4 font-mono text-xs tracking-[0.08em] text-[var(--color-on-ink-muted)] uppercase dark:text-[var(--color-on-paper-muted)]">
              Sedes
            </p>
            <p className="text-sm text-[var(--color-on-ink-muted)] dark:text-[var(--color-on-paper-muted)]">
              {siteConfig.sedes.join(" · ")}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-[var(--container-wide)] flex-col gap-2 border-t border-[var(--color-ink-border)] px-6 py-6 text-xs text-[var(--color-on-ink-muted)] sm:flex-row sm:items-center sm:justify-between dark:border-[var(--color-paper-border)] dark:text-[var(--color-on-paper-muted)]">
        <p>
          © {year} {siteConfig.companyLegal}. Todos los derechos reservados.
        </p>
        <p className="font-mono">
          {siteConfig.name} {siteConfig.version}
        </p>
      </div>
    </footer>
  )
}
