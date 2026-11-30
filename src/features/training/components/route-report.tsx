"use client";

import { useState } from "react";
import { Download, Loader2, Users } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";

import { useReport } from "../hooks/use-training";
import { daysSince, formatDay, formatPlainDay } from "../lib/format";
import type { TrainingScope } from "../lib/scope";
import { downloadReport } from "../services/training.service";
import type { ReportCell } from "../types/training.types";
import { LoadError } from "./training-screen";

/** Who entered in the last 90 days: the «nuevos ingresos» the matrix is for. */
const NEW_HIRE_DAYS = 90;

function cellText(cell: ReportCell, hasQuiz: boolean): string {
  if (!cell.assigned) return "No aplica";
  if (!cell.attended_at) return "Pendiente";
  if (!hasQuiz) return `Leído ${formatDay(cell.attended_at)}`;
  if (cell.passed) return `Aprobado ${cell.best_score ?? 0} %`;
  if (cell.attempts > 0) return `No aprobado ${cell.best_score ?? 0} % · ${cell.attempts} ${cell.attempts === 1 ? "intento" : "intentos"}`;
  return `Leído, sin evaluación`;
}

/**
 * The record the matrix asks for: for each person of the route's areas, the
 * reading they confirmed and their evaluation, step by step. The CSV carries
 * every attempt; the table shows the best one.
 */
export default function RouteReport({ scope, routeId, slug }: { scope: TrainingScope; routeId: string; slug: string }) {
  const report = useReport(scope, routeId);
  const [onlyNew, setOnlyNew] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (report.isPending) {
    return <div className="h-64 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el reporte" />;
  }
  if (report.isError) {
    return <LoadError error={report.error} onRetry={() => void report.refetch()} subject="el reporte" />;
  }

  const { steps, people } = report.data;
  const shown = onlyNew ? people.filter((person) => person.hire_date !== null && daysSince(person.hire_date) <= NEW_HIRE_DAYS) : people;

  const download = async () => {
    setDownloading(true);
    try {
      await downloadReport(scope, routeId, slug);
    } catch (failure) {
      toast.error(errorMessage(failure as Error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleChip active={onlyNew} onClick={() => setOnlyNew((current) => !current)}>
          Ingresos de los últimos {NEW_HIRE_DAYS} días
        </ToggleChip>
        <Button variant="outline" onClick={() => void download()} disabled={downloading} className="max-md:h-11">
          {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          Descargar CSV
        </Button>
      </div>

      {shown.length === 0 ? (
        <StatePanel icon={Users} title={onlyNew ? "Nadie entró en los últimos 90 días" : "Nadie sigue esta ruta todavía"}>
          {onlyNew
            ? "Quita el filtro para ver a todas las personas de las áreas de la ruta."
            : "Aparecen aquí las personas de las áreas de la ruta y las que se asignen en «Personas asignadas»."}
        </StatePanel>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm" style={{ minWidth: `${24 + steps.length * 10}rem` }}>
            <caption className="sr-only">Lectura y evaluación por persona y paso</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="sticky left-0 bg-canvas-subtle px-3 py-2">
                  Persona
                </th>
                <th scope="col" className="px-3 py-2">Avance</th>
                {steps.map((step, index) => (
                  <th key={step.id} scope="col" className="px-3 py-2 align-bottom normal-case tracking-normal">
                    <span className="block font-mono text-[11px]">Paso {index + 1}</span>
                    <span className="line-clamp-2 font-medium text-text-primary" title={`${step.section_title} · ${step.title}`}>
                      {step.title}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((person) => (
                <tr key={person.user_id}>
                  <th scope="row" className="sticky left-0 max-w-64 bg-surface px-3 py-2 text-left font-normal">
                    <span className="block truncate font-medium">{person.name}</span>
                    <span className="block truncate text-[13px] text-text-secondary">
                      {[
                        person.area_name ? `${person.area_name} · ${person.role_name ?? "Sin rol"}` : null,
                        person.assigned_directly ? "Asignación directa" : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {person.hire_date && (
                      <span className="block text-[13px] text-text-secondary">Ingreso {formatPlainDay(person.hire_date)}</span>
                    )}
                  </th>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                    {person.completed_steps} de {person.total_steps}
                  </td>
                  {person.cells.map((cell) => {
                    const step = steps.find((item) => item.id === cell.step_id);
                    return (
                      <td key={cell.step_id} className="px-3 py-2 text-[13px]">
                        <span className={cell.assigned ? undefined : "text-text-secondary"}>{cellText(cell, step?.has_quiz ?? false)}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
