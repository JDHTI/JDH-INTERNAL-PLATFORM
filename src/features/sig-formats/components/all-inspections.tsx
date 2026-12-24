"use client";

import PageHeader from "@/shared/components/page-header";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { formatsPath } from "../lib/format";
import InspectionsList from "./inspections-list";

/** The inspections of every format of the area, latest inspected first (GET /formats/inspections?area=). */
export default function AllInspections({ area }: { area: string }) {
  useBreadcrumbLabel(`${formatsPath(area)}/inspecciones`, "Inspecciones");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Todas las inspecciones"
        description="Las inspecciones de todos los formatos, la más reciente primero. Abre una para ver sus respuestas, descargar su Excel o adjuntar soportes."
      />
      <InspectionsList area={area} slug={null} />
    </div>
  );
}
