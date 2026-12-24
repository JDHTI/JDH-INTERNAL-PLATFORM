"use client";

import { AlertTriangle, Check, Loader2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import type { StepProgress } from "../lib/answers";
import { formatKg, type Tally } from "../lib/format";

const percent = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const MAX_FINDINGS = 6;

function progressText(progress: StepProgress | undefined): string | null {
  if (!progress) return null;
  if (progress.kind === "rows") {
    return `${progress.count} ${progress.count === 1 ? progress.label.toLowerCase() : "filas"}`;
  }
  return `${progress.done}/${progress.total}`;
}

/**
 * The desktop's column beside the form, fixed while the checklist scrolls: where the inspection
 * stands (compliance and its counts), every step with its progress to jump between them, the
 * findings found so far, and «Registrar inspección», always within reach. On the phone the same
 * facts live in the bar on top and the closing step.
 */
export default function FormRail({
  steps,
  step,
  onStep,
  progress,
  stepsWithErrors,
  tally,
  score,
  weight,
  findings,
  missing,
  onSubmit,
  isSubmitting,
}: {
  steps: string[];
  step: number;
  onStep: (step: number) => void;
  progress: StepProgress[];
  stepsWithErrors: Set<number>;
  tally: Tally;
  score: number | null;
  /** The kilograms so far, in the place of the compliance; null for a format answered on a scale. */
  weight: number | null;
  findings: { step: number; text: string }[];
  /** How many things are missing, once the person tried to register. */
  missing: number;
  onSubmit: () => void;
  isSubmitting: boolean;
}) {
  return (
    <aside
      aria-label="Resumen de la inspección"
      // Sticks under the top of the scrolling main; its own scroll when the window is short.
      className="sticky top-0 hidden max-h-[calc(100dvh-7.5rem)] min-w-0 flex-col gap-4 overflow-y-auto overscroll-contain rounded-lg border border-border bg-surface p-4 [scrollbar-width:thin] xl:flex"
    >
      <div aria-live="polite">
        <p className="text-[13px] text-text-secondary">{weight === null ? "Cumplimiento" : "Total pesado"}</p>
        <p className="tabular text-3xl font-semibold tracking-tight">
          {weight !== null ? formatKg(weight) : score === null ? "Sin datos" : `${percent.format(score)} %`}
        </p>
        <dl className={cn("mt-2 grid grid-cols-3 gap-2 text-[13px]", weight !== null && "hidden")}>
          <div>
            <dt className="text-text-secondary">Cumplen</dt>
            <dd className="tabular text-base font-semibold">{tally.ok}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">Hallazgos</dt>
            <dd className="tabular text-base font-semibold">{tally.bad}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">No aplican</dt>
            <dd className="tabular text-base font-semibold">{tally.na}</dd>
          </div>
        </dl>
      </div>

      <nav aria-label="Pasos del formato" className="border-t border-border pt-3">
        <ol className="space-y-0.5">
          {steps.map((name, index) => {
            const isCurrent = index === step;
            const hasError = stepsWithErrors.has(index);
            const text = progressText(progress[index]);
            const isComplete = progress[index]?.kind === "ratio" && progress[index].done === (progress[index] as { total: number }).total;
            return (
              <li key={name + index}>
                <button
                  type="button"
                  onClick={() => onStep(index)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors duration-150",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    isCurrent ? "bg-primary-subtle font-medium" : "hover:bg-canvas-subtle"
                  )}
                >
                  <span className="tabular w-4 shrink-0 text-text-secondary">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate" title={name}>
                    {name}
                  </span>
                  {hasError ? (
                    <span className="flex shrink-0 items-center gap-1 text-[13px] text-danger">
                      <AlertTriangle className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">Falta información</span>
                    </span>
                  ) : isComplete ? (
                    <Check className="size-3.5 shrink-0 text-success" aria-label="Completo" />
                  ) : null}
                  {text && <span className="tabular shrink-0 text-[13px] text-text-secondary">{text}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {findings.length > 0 && (
        <div className="space-y-1.5 border-t border-border pt-3">
          <p className="text-[13px] font-medium">Hallazgos</p>
          <ul className="space-y-1">
            {findings.slice(0, MAX_FINDINGS).map((finding) => (
              <li key={`${finding.step}-${finding.text}`}>
                <button
                  type="button"
                  onClick={() => onStep(finding.step)}
                  className="w-full truncate rounded-sm text-left text-[13px] text-text-secondary hover:text-text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  title={finding.text}
                >
                  {finding.text}
                </button>
              </li>
            ))}
          </ul>
          {findings.length > MAX_FINDINGS && (
            <p className="text-[13px] text-text-secondary">Y {findings.length - MAX_FINDINGS} más.</p>
          )}
        </div>
      )}

      <div className="mt-auto space-y-2 border-t border-border pt-3">
        {missing > 0 && (
          <p className="text-[13px] text-danger">
            Falta información en {missing} {missing === 1 ? "campo" : "campos"}. Los pasos marcados te llevan a ellos.
          </p>
        )}
        <Button size="lg" className="w-full" onClick={onSubmit} disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Registrar inspección
        </Button>
      </div>
    </aside>
  );
}
