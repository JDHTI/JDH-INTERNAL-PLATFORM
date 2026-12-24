"use client";

import Link from "next/link";
import { Plus } from "lucide-react";

import { buttonVariants } from "@/shared/components/ui/button";
import { formatIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { useAreaFormat } from "../hooks/use-sig-formats";
import { formatPath, hasScale } from "../lib/format";
import type { Format } from "../types/sig-formats.types";
import FormatHeader from "./format-header";
import { FormatHelp } from "./format-help";
import { FormatError, FormatSkeleton } from "./format-states";
import IndicatorScreen from "./indicator-screen";
import InspectionsList from "./inspections-list";

/** A format of the area: one that is filled, or an indicator computed out of others. */
export default function FormatScreen({ area, slug }: { area: string; slug: string }) {
  const found = useAreaFormat(area, slug);
  useBreadcrumbLabel(formatPath(area, slug), found.status === "ready" ? found.format.short_name : undefined);

  if (found.status === "pending") return <FormatSkeleton />;
  if (found.status === "error") return <FormatError error={found.error} onRetry={found.refetch} area={area} />;
  if (found.format.kind === "indicador") return <IndicatorScreen area={area} format={found.format} />;
  return <InspectionsScreen area={area} format={found.format} />;
}

/**
 * Its SIG code and version, its instructions, «Nueva inspección» for whoever registers (the
 * screen's one primary action, large on the phone), and the inspections below.
 */
function InspectionsScreen({ area, format }: { area: string; format: Format }) {
  const newHref = `${formatPath(area, format.slug)}/nueva`;
  const count = new Intl.NumberFormat("es-CO").format(format.inspections);

  return (
    <div className="space-y-6">
      <FormatHeader
        area={area}
        format={format}
        line={
          format.inspections === 0
            ? "Sin inspecciones todavía."
            : `${count} ${format.inspections === 1 ? "inspección" : "inspecciones"}${
                format.last_inspected_on ? `, la última del ${formatIso(format.last_inspected_on)}` : ""
              }.`
        }
        actions={
          format.can_register && (
            <Link href={newHref} className={cn(buttonVariants({ size: "lg" }), "max-md:h-12 max-md:text-base")}>
              <Plus aria-hidden="true" />
              Nueva inspección
            </Link>
          )
        }
      />

      <FormatHelp definition={format.definition} />

      <section aria-labelledby="inspecciones-titulo" className="space-y-3">
        <h2 id="inspecciones-titulo" className="text-xl font-semibold tracking-tight">
          Inspecciones
        </h2>
        <InspectionsList
          area={area}
          slug={format.slug}
          hasCompliance={hasScale(format.definition)}
          emptyAction={
            format.can_register ? (
              <Link href={newHref} className={buttonVariants({ variant: "outline" })}>
                <Plus aria-hidden="true" />
                Registrar la primera
              </Link>
            ) : undefined
          }
        />
      </section>
    </div>
  );
}
