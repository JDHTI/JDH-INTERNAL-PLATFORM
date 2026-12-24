"use client";

import { createElement } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardList, List } from "lucide-react";

import PageHeader from "@/shared/components/page-header";
import StatePanel from "@/shared/components/state-panel";
import { buttonVariants } from "@/shared/components/ui/button";
import { formatIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";

import { useFormats } from "../hooks/use-sig-formats";
import { formatIcon, formatPath, formatsPath, groupFormats, type FormatCategory } from "../lib/format";
import { FormatError } from "./format-states";

const count = new Intl.NumberFormat("es-CO");

/** Columns a category takes: one per format, up to the three of the page. */
const span = (category: FormatCategory) => Math.min(category.formats.length, 3);
const SPAN: Record<number, string> = { 2: "@2xl/index:col-span-2", 3: "@2xl/index:col-span-2 @5xl/index:col-span-3" };
const CARDS: Record<number, string> = { 2: "@2xl/index:grid-cols-2", 3: "@2xl/index:grid-cols-2 @5xl/index:grid-cols-3" };

/**
 * Formatos' own page: the area's formats by category, as the menu has them, each with its code,
 * version and how many inspections it has. On the phone, where the menu is a drawer away,
 * this is the way in.
 */
export default function FormatsIndex({ area }: { area: string }) {
  const formats = useFormats(area);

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
        <FormatError error={formats.error} onRetry={() => formats.refetch()} area={area} />
      ) : formats.data.length === 0 ? (
        <StatePanel icon={ClipboardList} title="No hay formatos activos">
          Cuando el SIG publique un formato en la plataforma, aparece aquí y en el menú.
        </StatePanel>
      ) : (
        <div className="grid gap-x-2 gap-y-6 @2xl/index:grid-cols-2 @5xl/index:grid-cols-3">
        {/* The short categories first, so they share a line instead of leaving one almost empty each. */}
        {[...groupFormats(formats.data)].sort((a, b) => span(a) - span(b)).map((category) => (
          <section
            key={category.key}
            aria-labelledby={`categoria-${category.key}`}
            className={cn("space-y-2", SPAN[span(category)])}
          >
            <div>
              <h2 id={`categoria-${category.key}`} className="text-base font-semibold">
                {category.label}
              </h2>
              <p className="text-[13px] text-text-secondary">
                {category.processes.map((process) => `${process.code} ${process.name}`).join(" · ")}
              </p>
            </div>
            {/* One list on the phone; two or three columns of cards as the page widens, so a row
                does not stretch its name and its counts to the two edges of the screen. */}
            <ul className={cn("grid gap-2", CARDS[span(category)])}>
              {category.formats.map((format) => (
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
                        {format.kind === "indicador" ? (
                          <span className="text-text-secondary">Se calcula con lo registrado en otros formatos</span>
                        ) : (
                          <>
                            {count.format(format.inspections)} {format.inspections === 1 ? "inspección" : "inspecciones"}
                            <span className="text-text-secondary">
                              {" · "}
                              {format.last_inspected_on ? `última del ${formatIso(format.last_inspected_on)}` : "sin registros"}
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        </div>
      )}
    </div>
  );
}
