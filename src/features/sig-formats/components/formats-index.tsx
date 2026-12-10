"use client";

import { createElement } from "react";
import Link from "next/link";
import { AlertCircle, ChevronRight, ClipboardList, List, RotateCw } from "lucide-react";

import PageHeader from "@/shared/components/page-header";
import StatePanel from "@/shared/components/state-panel";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";
import { formatIso } from "@/shared/lib/iso-date";

import { useFormats } from "../hooks/use-sig-formats";
import { formatIcon, formatPath, formatsPath, groupFormats } from "../lib/format";

const count = new Intl.NumberFormat("es-CO");

/**
 * Formatos' own page: every format by process and category, as the menu has them, each with its
 * code, version and how many inspections it has. On the phone, where the menu is a drawer away,
 * this is the way in.
 */
export default function FormatsIndex({ area }: { area: string }) {
  const formats = useFormats();

  return (
    <div className="@container/index space-y-6">
      <PageHeader
        title="Formatos"
        description="Los formatos del sistema de gestión que se diligencian en la plataforma. Cada inspección queda con su consecutivo, su versión y quién la registró."
        aside={
          <Link href={`${formatsPath(area)}/inspecciones`} className={buttonVariants({ variant: "outline", size: "lg" })}>
            <List aria-hidden="true" />
            Todas las inspecciones
          </Link>
        }
      />

      {formats.isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Cargando los formatos">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="h-16 animate-pulse rounded-lg bg-canvas-subtle" />
          ))}
        </div>
      ) : formats.isError ? (
        <StatePanel
          icon={AlertCircle}
          tone="danger"
          title="No se pudieron cargar los formatos"
          action={
            <Button variant="outline" onClick={() => formats.refetch()}>
              <RotateCw aria-hidden="true" />
              Reintentar
            </Button>
          }
        >
          {errorMessage(formats.error)}
        </StatePanel>
      ) : formats.data.length === 0 ? (
        <StatePanel icon={ClipboardList} title="No hay formatos activos">
          Cuando el SIG publique un formato en la plataforma, aparece aquí y en el menú.
        </StatePanel>
      ) : (
        groupFormats(formats.data).map((process) => (
          <section key={process.code} aria-labelledby={`proceso-${process.code}`} className="space-y-4">
            <h2 id={`proceso-${process.code}`} className="text-xl font-semibold tracking-tight">
              <span className="tabular font-mono text-base text-text-secondary">{process.code}</span> {process.name}
            </h2>
            {process.categories.map((category) => (
              <div key={category.key} className="space-y-2">
                <h3 className="text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase">{category.label}</h3>
                {/* One list on the phone; two or three columns of cards as the page widens, so a
                    row does not stretch its name and its counts to the two edges of the screen. */}
                <ul className="grid gap-2 @2xl/index:grid-cols-2 @5xl/index:grid-cols-3">
                  {category.formats.map((format) => {
                    return (
                      <li key={format.slug}>
                        <Link
                          href={formatPath(area, format.slug)}
                          className="flex h-full items-center gap-3 rounded-lg border border-border bg-surface px-3 py-3 hover:bg-primary-subtle focus-visible:outline-offset-2 md:px-4"
                        >
                          {createElement(formatIcon(format.icon), { className: "size-5 shrink-0 text-text-secondary", "aria-hidden": true })}
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{format.short_name}</span>
                            <span className="tabular block truncate text-[13px] text-text-secondary">
                              {format.code} · Versión {format.version}
                            </span>
                            {/* Under the name, not at the far edge: the card reads top to bottom at any width. */}
                            <span className="tabular mt-1 block text-[13px]">
                              {count.format(format.inspections)} {format.inspections === 1 ? "inspección" : "inspecciones"}
                              <span className="text-text-secondary">
                                {" · "}
                                {format.last_inspected_on ? `última del ${formatIso(format.last_inspected_on)}` : "sin registros"}
                              </span>
                            </span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
