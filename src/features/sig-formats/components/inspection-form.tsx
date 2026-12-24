"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, ChartPie, Check, Loader2, Lock } from "lucide-react";

import { useSession } from "@/features/session/hooks/use-session";
import StatePanel from "@/shared/components/state-panel";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { errorMessage } from "@/shared/lib/api-client";
import { toIso } from "@/shared/lib/iso-date";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { useAreaFormat, useFormatSites, useRegisterInspection } from "../hooks/use-sig-formats";
import {
  emptyDraft,
  errorKey,
  findingsOf,
  stepProgress,
  toRequest,
  validateDraft,
  type Draft,
  type DraftErrors,
} from "../lib/answers";
import { formatKg, formatPath, hasScale, inspectionPath, tallyAnswers, tallyScore, totalWeight, versionLine } from "../lib/format";
import type {
  ChecklistAnswers,
  FieldsAnswers,
  Format,
  SectionAnswers,
  TableAnswers,
} from "../types/sig-formats.types";
import { ChecklistStep, FieldsStep, SpecField, TableStep } from "./form-sections";
import { FormatHelp } from "./format-help";
import FormRail from "./form-rail";
import { FormatError, FormatSkeleton } from "./format-states";

const percent = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

/**
 * «Nueva inspección», built from the format's definition and made for the phone: one step per
 * part of the sheet (the header, each section, the closing), the compliance so far always in
 * view, and large answer buttons. Nothing is sent until the last step; the API checks it again.
 */
export default function InspectionForm({ area, slug }: { area: string; slug: string }) {
  const found = useAreaFormat(area, slug);
  useBreadcrumbLabel(formatPath(area, slug), found.status === "ready" ? found.format.short_name : undefined);
  useBreadcrumbLabel(`${formatPath(area, slug)}/nueva`, "Nueva inspección");

  if (found.status === "pending") return <FormatSkeleton />;
  if (found.status === "error") return <FormatError error={found.error} onRetry={found.refetch} area={area} />;
  if (found.format.kind === "indicador") {
    return (
      <StatePanel
        icon={ChartPie}
        title="Este formato no se diligencia"
        action={
          <Link href={formatPath(area, slug)} className={buttonVariants({ variant: "outline" })}>
            Ver el indicador
          </Link>
        }
      >
        Se calcula con lo registrado en otros formatos. Desde el indicador se llega a cada uno.
      </StatePanel>
    );
  }
  if (!found.format.can_register) {
    return (
      <StatePanel
        icon={Lock}
        title="No puedes registrar inspecciones de este formato"
        action={
          <Link href={formatPath(area, slug)} className={buttonVariants({ variant: "outline" })}>
            Ver las inspecciones registradas
          </Link>
        }
      >
        Registrar pide el permiso de gestión de Formatos. Pídeselo al líder del área.
      </StatePanel>
    );
  }
  // Keyed by the version: a new version published while the form is open starts it again.
  return <FormBody key={found.format.version} area={area} format={found.format} />;
}

function FormBody({ area, format }: { area: string; format: Format }) {
  const router = useRouter();
  const definition = format.definition;
  const today = toIso(new Date());
  const { data: user } = useSession();
  const sites = useFormatSites(definition.header.some((spec) => spec.type === "site") || hasSiteColumn(format));
  const register = useRegisterInspection(format.slug);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(definition, today));
  const [step, setStep] = useState(0);
  // Errors show once the person tried to send; from then on they follow the edits.
  const [attempted, setAttempted] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const idPrefix = `insp-${format.slug}`;

  // Not «Cierre»: F.06 has a section with that name.
  const steps = ["Datos generales", ...definition.sections.map((section) => section.title), "Observaciones y registro"];
  const last = steps.length - 1;
  const validation: DraftErrors = attempted ? validateDraft(definition, draft, today) : { byKey: {}, messages: [] };
  const errors = validation.byKey;
  const stepsWithErrors = new Set(validation.messages.map((message) => message.step));
  const tally = tallyAnswers(definition, draft.sections);
  const score = tallyScore(tally);
  const weight = hasScale(definition) ? null : totalWeight(definition, draft.sections);
  const progress = stepProgress(definition, draft);

  // A long form lost to a stray back gesture is an hour of work: the browser asks first.
  const isDirty = JSON.stringify(draft) !== JSON.stringify(emptyDraft(definition, today));
  useEffect(() => {
    if (!isDirty || register.isSuccess) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, register.isSuccess]);

  const goTo = (next: number) => {
    setStep(next);
    topRef.current?.scrollIntoView({ block: "start" });
  };

  const setSection =
    <A extends SectionAnswers>(key: string, fallback: A) =>
    (update: (current: A) => A) =>
      setDraft((current) => ({
        ...current,
        sections: { ...current.sections, [key]: update((current.sections[key] as A | undefined) ?? fallback) },
      }));

  const submit = () => {
    setAttempted(true);
    const found = validateDraft(definition, draft, today);
    if (found.messages.length > 0) {
      goTo(found.messages[0].step === last ? last : found.messages[0].step);
      return;
    }
    register.mutate(toRequest(definition, draft), {
      onSuccess: (created) => router.push(`${inspectionPath(area, created.id)}?registrada=1`),
    });
  };

  return (
    <div ref={topRef} className="scroll-mt-4 space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight max-md:text-xl">Nueva inspección · {format.short_name}</h1>
        <p className="tabular text-sm text-text-secondary">{versionLine(format.code, format.version, format.issued_on)}</p>
      </header>

      {/* Phone and tablet: always in view while scrolling, where the inspection stands; from xl the
          column beside the form says it. Negative top: it sticks to the edge of the scrolling main,
          over its padding. */}
      <div className="sticky -top-4 z-10 -mx-4 border-b border-border bg-canvas px-4 py-2.5 md:-top-6 md:-mx-6 md:px-6 xl:hidden">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 truncate">
            <span className="text-text-secondary">
              Paso {step + 1} de {steps.length}
            </span>
            {/* On the phone the step's name is the heading right below. */}
            <span className="max-sm:hidden">
              <span className="text-text-secondary">:</span> <span className="font-medium">{steps[step]}</span>
            </span>
          </span>
          <span className="tabular shrink-0" aria-live="polite">
            <span className="text-text-secondary">{weight === null ? "Cumplimiento " : "Total pesado "}</span>
            <span className="font-semibold">
              {weight !== null ? formatKg(weight) : score === null ? "sin datos" : `${percent.format(score)} %`}
            </span>
            {tally.bad > 0 && (
              <span className="text-text-secondary">
                {" "}· {tally.bad} {tally.bad === 1 ? "hallazgo" : "hallazgos"}
              </span>
            )}
          </span>
        </div>
        {/* The steps, to jump between them; a dot marks the ones with something missing. */}
        <ol className="no-scrollbar mt-2 flex gap-1 overflow-x-auto" aria-label="Pasos del formato">
          {steps.map((name, index) => (
            <li key={name + index} className="shrink-0">
              <button
                type="button"
                onClick={() => goTo(index)}
                aria-current={index === step ? "step" : undefined}
                aria-label={`Paso ${index + 1}: ${name}${stepsWithErrors.has(index) ? " (falta información)" : ""}`}
                title={name}
                className={cn(
                  "flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border px-2 text-[13px] font-medium max-md:h-11 max-md:min-w-11",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  index === step
                    ? "border-primary bg-primary text-text-on-primary"
                    : stepsWithErrors.has(index)
                      ? "border-danger bg-danger-badge text-danger"
                      : "border-border-control text-text-primary hover:bg-canvas-subtle"
                )}
              >
                {stepsWithErrors.has(index) && index !== step && <AlertTriangle className="size-3.5" aria-hidden="true" />}
                <span className="tabular">{index + 1}</span>
                <span className="hidden max-w-36 truncate lg:inline">{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* From xl (below it the column would leave the form too narrow for its rows), the form and its
          summary column side by side; the form is a container, so its
          sections lay out by the width they really get (the sidebar open or collapsed). */}
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_17rem] xl:items-start xl:gap-6 2xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="@container/form min-w-0 space-y-4">
      <section aria-labelledby={`${idPrefix}-step`} className="space-y-4">
        <h2 id={`${idPrefix}-step`} className="text-xl font-semibold tracking-tight">
          {steps[step]}
        </h2>

        {step === 0 && (
          <>
            <FormatHelp definition={definition} />
            {/* Two to four fields per line as the form widens: F.05's eight fit in two lines. */}
            <div className="grid gap-4 rounded-lg border border-border bg-surface p-3 @lg/form:grid-cols-2 @3xl/form:grid-cols-3 @6xl/form:grid-cols-4 md:p-4">
              <Field
                label="Fecha de la inspección"
                htmlFor={`${idPrefix}-fecha`}
                error={errors[errorKey.inspectedOn()]}
              >
                <DatePicker
                  id={`${idPrefix}-fecha`}
                  value={draft.inspectedOn}
                  onChange={(inspectedOn) => setDraft((current) => ({ ...current, inspectedOn }))}
                  max={today}
                  aria-invalid={Boolean(errors[errorKey.inspectedOn()])}
                  className="max-md:h-11 max-md:text-base"
                />
              </Field>
              <Field
                label="Quién inspeccionó"
                htmlFor={`${idPrefix}-inspector`}
                optional
                hint={user ? `Si lo dejas vacío, queda ${user.displayName}.` : "Si lo dejas vacío, quedas tú."}
              >
                <Input
                  id={`${idPrefix}-inspector`}
                  value={draft.inspectorName}
                  maxLength={200}
                  onChange={(event) => setDraft((current) => ({ ...current, inspectorName: event.target.value }))}
                  className="max-md:h-11 max-md:text-base"
                />
              </Field>
              {definition.header.map((spec) => (
                <div key={spec.key} className={cn(spec.type === "textarea" && "@lg/form:col-span-2")}>
                  <SpecField
                    id={`${idPrefix}-h-${spec.key}`}
                    spec={spec}
                    definition={definition}
                    value={draft.header[spec.key]}
                    onChange={(value) =>
                      setDraft((current) => {
                        const header = { ...current.header };
                        if (value === undefined) delete header[spec.key];
                        else header[spec.key] = value;
                        return { ...current, header };
                      })
                    }
                    error={errors[errorKey.header(spec.key)]}
                    sites={sites.data ?? []}
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {definition.sections.map((section, index) => {
          if (step !== index + 1) return null;
          const common = {
            definition,
            errors,
            sites: sites.data ?? [],
            idPrefix,
          };
          if (section.kind === "checklist") {
            const done = progress[index + 1];
            return (
              <div key={section.key} className="space-y-3">
                {/* Said once for the section, not «(opcional)» on every item. The count is how one
                    knows a long optional section (43 items in P.32.F.01) was gone through. */}
                {section.required === false && (
                  <p className="text-sm text-text-secondary">
                    Ningún ítem es obligatorio: deja sin calificar lo que la sede no tiene.
                    {done?.kind === "ratio" && (
                      <span className="tabular text-text-primary">
                        {" "}
                        Calificados: {done.done} de {done.total}.
                      </span>
                    )}
                  </p>
                )}
                <ChecklistStep
                  {...common}
                  section={section}
                  answers={(draft.sections[section.key] ?? {}) as ChecklistAnswers}
                  onChange={setSection<ChecklistAnswers>(section.key, {})}
                />
              </div>
            );
          }
          if (section.kind === "table") {
            return (
              <TableStep
                key={section.key}
                {...common}
                section={section}
                answers={(draft.sections[section.key] ?? []) as TableAnswers}
                onChange={setSection<TableAnswers>(section.key, [])}
              />
            );
          }
          return (
            <FieldsStep
              key={section.key}
              {...common}
              section={section}
              answers={(draft.sections[section.key] ?? {}) as FieldsAnswers}
              onChange={setSection<FieldsAnswers>(section.key, {})}
            />
          );
        })}

        {step === last && (
          <div className="space-y-4">
            <Field label="Observaciones" htmlFor={`${idPrefix}-obs`} optional hint="Lo que no cabe en los ítems: el contexto de la inspección o lo que queda pendiente.">
              <Textarea
                id={`${idPrefix}-obs`}
                rows={4}
                maxLength={4000}
                value={draft.observations}
                onChange={(event) => setDraft((current) => ({ ...current, observations: event.target.value }))}
                className="max-md:text-base"
              />
            </Field>
            <dl
              className={cn(
                "grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface p-3 text-sm md:p-4 xl:hidden",
                weight !== null && "hidden"
              )}
            >
              <div>
                <dt className="text-text-secondary">Cumplen</dt>
                <dd className="tabular text-xl font-semibold">{tally.ok}</dd>
              </div>
              <div>
                <dt className="text-text-secondary">Hallazgos</dt>
                <dd className="tabular text-xl font-semibold">{tally.bad}</dd>
              </div>
              <div>
                <dt className="text-text-secondary">No aplican</dt>
                <dd className="tabular text-xl font-semibold">{tally.na}</dd>
              </div>
            </dl>
            {validation.messages.length > 0 && (
              <div role="alert" className="space-y-2 rounded-md bg-danger-surface px-3 py-2.5 text-sm text-danger">
                <p className="font-medium">Antes de registrar, completa lo que falta:</p>
                <ul className="space-y-1">
                  {validation.messages.slice(0, 8).map((message) => (
                    <li key={message.text}>
                      <button
                        type="button"
                        onClick={() => goTo(message.step)}
                        className="rounded-sm text-left underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {message.text}
                      </button>
                    </li>
                  ))}
                </ul>
                {validation.messages.length > 8 && <p>Y {validation.messages.length - 8} más.</p>}
              </div>
            )}
            {register.isError && (
              <p role="alert" className="rounded-md bg-danger-surface px-3 py-2.5 text-sm text-danger">
                {errorMessage(register.error)}
              </p>
            )}
            <p className="text-[13px] text-text-secondary">
              Una inspección registrada no se edita: si algo queda mal, la gestión del área la anula y se registra de nuevo.
            </p>
          </div>
        )}
      </section>

      {/* Back and forward, under the thumb on the phone; the primary action is the last step's. */}
      <div className="flex gap-2 border-t border-border pt-4 max-md:[&>*]:h-11 max-md:[&>*]:flex-1">
        {step > 0 ? (
          <Button variant="outline" size="lg" onClick={() => goTo(step - 1)}>
            <ArrowLeft aria-hidden="true" />
            Anterior
          </Button>
        ) : (
          <Link href={formatPath(area, format.slug)} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Cancelar
          </Link>
        )}
        <span className="flex-1 max-md:hidden" />
        {step < last ? (
          <Button size="lg" variant="secondary" onClick={() => goTo(step + 1)}>
            Siguiente
            <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          // From xl the column beside the form holds «Registrar»: one primary action on screen.
          <Button size="lg" className="xl:hidden" onClick={submit} disabled={register.isPending}>
            {register.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
            Registrar inspección
          </Button>
        )}
      </div>
      </div>

      <FormRail
        steps={steps}
        step={step}
        onStep={goTo}
        progress={progress}
        stepsWithErrors={stepsWithErrors}
        tally={tally}
        score={score}
        weight={weight}
        findings={findingsOf(definition, draft)}
        missing={validation.messages.length}
        onSubmit={submit}
        isSubmitting={register.isPending}
      />
      </div>
    </div>
  );
}

function hasSiteColumn(format: Format) {
  return format.definition.sections.some(
    (section) =>
      (section.kind === "table" && section.columns.some((column) => column.type === "site")) ||
      (section.kind === "checklist" && (section.item_fields ?? []).some((spec) => spec.type === "site")) ||
      (section.kind === "fields" && section.fields.some((spec) => spec.type === "site"))
  );
}
