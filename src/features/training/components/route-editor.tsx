"use client";

import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ClipboardCheck,
  FileText,
  Link2,
  ListPlus,
  Lock,
  Pencil,
  Plus,
  SearchX,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/shared/components/page-header";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { ApiError, errorMessage } from "@/shared/lib/api-client";

import {
  trainingKeys,
  useRoute,
  useRouteEdit,
  useTrainingOptions,
  useTrainingPermissions,
  useUpdateRoute,
} from "../hooks/use-training";
import { scopeHref, scopeTitle, type TrainingScope } from "../lib/scope";
import {
  createSection,
  createStep,
  deleteRoute,
  deleteSection,
  deleteStep,
  orderSections,
  orderSteps,
  saveQuiz,
  updateSection,
  updateStep,
} from "../services/training.service";
import type { RouteAdminDetail, SectionAdmin, StepAdmin } from "../types/training.types";
import QuizDialog from "./quiz-dialog";
import RouteAssignees from "./route-assignees";
import RouteFormDialog from "./route-form-dialog";
import RouteReport from "./route-report";
import SectionDialog from "./section-dialog";
import StepDialog from "./step-dialog";
import { LoadError } from "./training-screen";

type Tab = "contenido" | "personas" | "reporte";

type Deleting =
  | { kind: "route" }
  | { kind: "section"; section: SectionAdmin }
  | { kind: "step"; step: StepAdmin };

/** Swaps an item with its neighbor and returns the new order of ids. */
function moved<T extends { id: string }>(items: T[], index: number, direction: -1 | 1): string[] {
  const ids = items.map((item) => item.id);
  const target = index + direction;
  [ids[index], ids[target]] = [ids[target], ids[index]];
  return ids;
}

function sectionAudience(section: SectionAdmin): string {
  if (section.for_everyone) return "Para todos";
  if (section.roles.length === 0) return "Sin roles";
  return section.roles.map((role) => role.name).join(", ");
}

/**
 * One route, opened from its area or from «Gestión de formación»: its sections and steps (Contenido), who it is assigned to, and the record of
 * who read and passed what (Reporte). Every edit answers with the whole
 * route, which replaces the cached one; there is nothing to save at the end.
 */
export default function RouteEditor({ scope, routeId }: { scope: TrainingScope; routeId: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const permissions = useTrainingPermissions(scope);
  const canRead = permissions.data?.can_read === true;
  const canManage = permissions.data?.can_manage === true;
  const route = useRoute(scope, routeId, canRead);
  const options = useTrainingOptions(scope, canManage);
  const edit = useRouteEdit(scope, routeId, (run: () => Promise<RouteAdminDetail>) => run());
  const updateRoute = useUpdateRoute(scope, routeId);

  const [tab, setTab] = useState<Tab>("contenido");
  const [editingRoute, setEditingRoute] = useState(false);
  const [sectionDialog, setSectionDialog] = useState<SectionAdmin | "new" | null>(null);
  const [stepDialog, setStepDialog] = useState<{ section: SectionAdmin; step: StepAdmin | null } | null>(null);
  const [quizStep, setQuizStep] = useState<StepAdmin | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingRoute, setDeletingRoute] = useState(false);

  if (permissions.isPending || (canRead && route.isPending)) {
    return <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando la ruta" />;
  }
  if (permissions.isError) {
    return <LoadError error={permissions.error} onRetry={() => void permissions.refetch()} subject="tus permisos de las rutas" />;
  }
  if (!canRead) {
    return (
      <StatePanel icon={Lock} title="No tienes acceso a las rutas de formación">
        Tu rol en el área no incluye este módulo. Pídelo al líder del área.
      </StatePanel>
    );
  }
  if (route.isError) {
    if (route.error instanceof ApiError && route.error.status === 404) {
      return (
        <StatePanel
          icon={SearchX}
          title={scope.kind === "area" ? "Esta ruta no existe en el área" : "Esta ruta no existe"}
          action={
            <Button variant="outline" onClick={() => router.push(scopeHref(scope) as Route)}>
              Ver las rutas
            </Button>
          }
        >
          {scope.kind === "area" ? "Puede que la hayan eliminado o que sea de otra área." : "Puede que la hayan eliminado."}
        </StatePanel>
      );
    }
    return <LoadError error={route.error} onRetry={() => void route.refetch()} subject="la ruta" />;
  }

  const data = route.data!;
  const run = (task: () => Promise<RouteAdminDetail>, done: string) =>
    edit.mutate(task, {
      onSuccess: () => toast.success(done),
      onError: (failure) => toast.error(errorMessage(failure)),
    });

  const togglePublished = () =>
    updateRoute.mutate(
      { published: !data.published },
      {
        onSuccess: () => toast.success(data.published ? "La ruta volvió a borrador: ya nadie la ve." : "Ruta publicada."),
        onError: (failure) => toast.error(errorMessage(failure)),
      }
    );

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteError(null);
    try {
      if (deleting.kind === "route") {
        setDeletingRoute(true);
        await deleteRoute(scope, routeId);
        client.removeQueries({ queryKey: trainingKeys.route(scope, routeId) });
        await client.invalidateQueries({ queryKey: trainingKeys.routes(scope) });
        toast.success("Ruta eliminada.");
        router.push(scopeHref(scope) as Route);
        return;
      }
      const task =
        deleting.kind === "section" ? () => deleteSection(scope, deleting.section.id) : () => deleteStep(scope, deleting.step.id);
      await edit.mutateAsync(task);
      toast.success(deleting.kind === "section" ? "Tramo eliminado." : "Paso eliminado.");
      setDeleting(null);
    } catch (failure) {
      setDeleteError(errorMessage(failure as Error));
    } finally {
      setDeletingRoute(false);
    }
  };

  const deleteTitle =
    deleting?.kind === "route"
      ? `¿Eliminar la ruta «${data.title}»?`
      : deleting?.kind === "section"
        ? `¿Eliminar el tramo «${deleting.section.title}»?`
        : deleting?.kind === "step"
          ? `¿Eliminar el paso «${deleting.step.title}»?`
          : "Eliminar";

  return (
    <div className="space-y-6">
      <Link
        href={scopeHref(scope) as Route}
        className="inline-flex items-center gap-1.5 text-[13px] text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {scopeTitle(scope)}
      </Link>

      <PageHeader title={data.title} description={data.description ?? undefined} />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={data.published ? "success" : "neutral"}>{data.published ? "Publicada" : "Borrador"}</Badge>
        <span className="text-[13px] text-text-secondary">
          {scope.kind === "global" && data.owner_area ? `Área dueña: ${data.owner_area.name} · ` : ""}
          La siguen: {data.audience.map((item) => item.name).join(", ")}
          {data.assignee_count > 0 &&
            ` y ${data.assignee_count} ${data.assignee_count === 1 ? "persona asignada" : "personas asignadas"}`}
        </span>
        {canManage && (
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Button variant="outline" onClick={() => setEditingRoute(true)} className="max-md:h-11">
              <Pencil aria-hidden="true" /> Datos de la ruta
            </Button>
            <Button variant={data.published ? "outline" : "primary"} onClick={togglePublished} disabled={updateRoute.isPending} className="max-md:h-11">
              {data.published ? "Volver a borrador" : "Publicar"}
            </Button>
            <Button variant="ghost" onClick={() => setDeleting({ kind: "route" })} aria-label="Eliminar la ruta" className="max-md:size-11" size="icon">
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {canManage && (
        <div role="tablist" aria-label="Vistas de la ruta" className="flex gap-1 border-b border-border">
          <ViewTab selected={tab === "contenido"} onSelect={() => setTab("contenido")} controls="route-panel">
            Contenido
          </ViewTab>
          <ViewTab selected={tab === "personas"} onSelect={() => setTab("personas")} controls="route-panel">
            Personas asignadas{data.assignee_count > 0 ? ` (${data.assignee_count})` : ""}
          </ViewTab>
          <ViewTab selected={tab === "reporte"} onSelect={() => setTab("reporte")} controls="route-panel">
            Reporte
          </ViewTab>
        </div>
      )}

      <div id="route-panel" role={canManage ? "tabpanel" : undefined}>
        {tab === "reporte" && canManage ? (
          <RouteReport scope={scope} routeId={routeId} slug={data.slug} />
        ) : tab === "personas" && canManage ? (
          <RouteAssignees scope={scope} routeId={routeId} published={data.published} />
        ) : (
          <div className="space-y-4">
            {data.sections.length === 0 && (
              <StatePanel icon={ListPlus} title="La ruta no tiene tramos">
                {canManage
                  ? "Empieza por un tramo para todos, como «Políticas del área», y luego uno por cada grupo de cargos."
                  : "Cuando el líder del área los agregue, aparecerán aquí."}
              </StatePanel>
            )}

            {data.sections.map((section, sectionIndex) => (
              <section key={section.id} aria-labelledby={`section-${section.id}`} className="rounded-lg border border-border bg-surface">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border p-3">
                  <div className="min-w-0 space-y-0.5">
                    <h2 id={`section-${section.id}`} className="text-base font-semibold">
                      {section.title}
                    </h2>
                    <p className="text-[13px] text-text-secondary">Lo ven: {sectionAudience(section)}</p>
                    {!section.for_everyone && section.roles.length === 0 && (
                      <p className="flex items-center gap-1.5 text-[13px] text-warning">
                        <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
                        Nadie ve este tramo. Elige sus roles o márcalo para todos.
                      </p>
                    )}
                  </div>
                  {canManage && (
                    <div className="flex shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={sectionIndex === 0 || edit.isPending}
                        onClick={() => run(() => orderSections(scope, routeId, moved(data.sections, sectionIndex, -1)), "Orden actualizado.")}
                        aria-label={`Subir el tramo ${section.title}`}
                        className="max-md:size-11"
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={sectionIndex === data.sections.length - 1 || edit.isPending}
                        onClick={() => run(() => orderSections(scope, routeId, moved(data.sections, sectionIndex, 1)), "Orden actualizado.")}
                        aria-label={`Bajar el tramo ${section.title}`}
                        className="max-md:size-11"
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => setSectionDialog(section)} aria-label={`Editar el tramo ${section.title}`} className="max-md:size-11">
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleting({ kind: "section", section })}
                        aria-label={`Eliminar el tramo ${section.title}`}
                        className="max-md:size-11"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>

                {section.steps.length === 0 ? (
                  <p className="px-3 py-3 text-[13px] text-text-secondary">El tramo no tiene pasos.</p>
                ) : (
                  <ol className="divide-y divide-border">
                    {section.steps.map((step, stepIndex) => (
                      <StepRow
                        key={step.id}
                        step={step}
                        number={stepIndex + 1}
                        canManage={canManage}
                        busy={edit.isPending}
                        isFirst={stepIndex === 0}
                        isLast={stepIndex === section.steps.length - 1}
                        onMove={(direction) =>
                          run(() => orderSteps(scope, section.id, moved(section.steps, stepIndex, direction)), "Orden actualizado.")
                        }
                        onEdit={() => setStepDialog({ section, step })}
                        onQuiz={() => setQuizStep(step)}
                        onDelete={() => setDeleting({ kind: "step", step })}
                      />
                    ))}
                  </ol>
                )}

                {canManage && (
                  <div className="border-t border-border p-2">
                    <Button variant="ghost" size="sm" onClick={() => setStepDialog({ section, step: null })} className="max-md:h-11">
                      <Plus aria-hidden="true" /> Agregar paso
                    </Button>
                  </div>
                )}
              </section>
            ))}

            {canManage && (
              <Button variant="outline" onClick={() => setSectionDialog("new")} className="max-md:h-11">
                <Plus aria-hidden="true" /> Agregar tramo
              </Button>
            )}
          </div>
        )}
      </div>

      {canManage && (
        <>
          <RouteFormDialog
            open={editingRoute}
            onOpenChange={setEditingRoute}
            scope={scope}
            route={data}
            options={options.data}
            isPending={updateRoute.isPending}
            onSubmit={async (input) => {
              await updateRoute.mutateAsync(input);
              toast.success("Ruta actualizada.");
              setEditingRoute(false);
            }}
          />
          <SectionDialog
            open={sectionDialog !== null}
            onOpenChange={(open) => !open && setSectionDialog(null)}
            section={sectionDialog === "new" ? null : sectionDialog}
            audience={data.audience}
            options={options.data}
            isPending={edit.isPending}
            onSubmit={async (input) => {
              const current = sectionDialog;
              await edit.mutateAsync(
                current === "new" || current === null ? () => createSection(scope, routeId, input) : () => updateSection(scope, current.id, input)
              );
              toast.success(current === "new" ? "Tramo agregado." : "Tramo actualizado.");
              setSectionDialog(null);
            }}
          />
          <StepDialog
            open={stepDialog !== null}
            onOpenChange={(open) => !open && setStepDialog(null)}
            source={{
              scope,
              routeId,
              // In an area its routes are its own; older API answers may lack the field.
              ownerArea: data.owner_area?.slug ?? scope.area,
            }}
            step={stepDialog?.step ?? null}
            isPending={edit.isPending}
            onSubmit={async (input) => {
              if (!stepDialog) return;
              const { section, step } = stepDialog;
              await edit.mutateAsync(step ? () => updateStep(scope, step.id, input) : () => createStep(scope, section.id, input));
              toast.success(step ? "Paso actualizado." : "Paso agregado.");
              setStepDialog(null);
            }}
          />
          <QuizDialog
            open={quizStep !== null}
            onOpenChange={(open) => !open && setQuizStep(null)}
            step={quizStep}
            isPending={edit.isPending}
            onSubmit={async (input) => {
              if (!quizStep) return;
              await edit.mutateAsync(() => saveQuiz(scope, quizStep.id, input));
              toast.success(input.passing_score === null ? "Evaluación quitada." : "Evaluación guardada.");
              setQuizStep(null);
            }}
          />
          <ConfirmDeleteDialog
            open={deleting !== null}
            onOpenChange={(open) => {
              if (!open && !edit.isPending && !deletingRoute) {
                setDeleting(null);
                setDeleteError(null);
              }
            }}
            title={deleteTitle}
            confirmLabel="Eliminar"
            onConfirm={() => void confirmDelete()}
            isPending={edit.isPending || deletingRoute}
            error={deleteError}
          >
            {deleting?.kind === "route"
              ? "Se borran sus tramos y pasos. Si alguien ya confirmó una lectura, la plataforma no deja eliminarla: vuélvela a borrador para guardar el registro."
              : deleting?.kind === "section"
                ? "Se borran sus pasos. Si alguien ya confirmó uno, la plataforma no deja eliminarlo."
                : "Si alguien ya lo confirmó, la plataforma no deja eliminarlo, para no perder el registro."}
          </ConfirmDeleteDialog>
        </>
      )}
    </div>
  );
}

function StepRow({
  step,
  number,
  canManage,
  busy,
  isFirst,
  isLast,
  onMove,
  onEdit,
  onQuiz,
  onDelete,
}: {
  step: StepAdmin;
  number: number;
  canManage: boolean;
  busy: boolean;
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
  onQuiz: () => void;
  onDelete: () => void;
}) {
  const Icon = step.kind === "documento" ? FileText : Link2;
  const source = step.kind === "documento" ? (step.document?.name ?? "Documento no disponible") : (step.url ?? "");
  return (
    <li className="flex flex-wrap items-start gap-3 px-3 py-2.5">
      <span className="w-5 pt-0.5 font-mono text-xs text-text-secondary tabular-nums">{number}</span>
      <Icon className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium">{step.title}</p>
        <p className="truncate text-[13px] text-text-secondary" title={source}>
          <span className="sr-only">{step.kind === "documento" ? "Documento: " : "Enlace: "}</span>
          {source}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {step.passing_score !== null && (
            <Badge tone="info">
              Evaluación · {step.questions.length} {step.questions.length === 1 ? "pregunta" : "preguntas"} · mínimo {step.passing_score} %
            </Badge>
          )}
          {step.attendance_count > 0 && (
            <Badge tone="neutral">
              {step.attendance_count} {step.attendance_count === 1 ? "lectura confirmada" : "lecturas confirmadas"}
            </Badge>
          )}
        </div>
      </div>
      {canManage && (
        <div className="flex shrink-0">
          <Button variant="ghost" size="icon-sm" disabled={isFirst || busy} onClick={() => onMove(-1)} aria-label={`Subir el paso ${step.title}`} className="max-md:size-11">
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" disabled={isLast || busy} onClick={() => onMove(1)} aria-label={`Bajar el paso ${step.title}`} className="max-md:size-11">
            <ArrowDown aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onQuiz} aria-label={`Evaluación del paso ${step.title}`} className="max-md:size-11">
            <ClipboardCheck aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Editar el paso ${step.title}`} className="max-md:size-11">
            <Pencil aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label={`Eliminar el paso ${step.title}`} className="max-md:size-11">
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      )}
    </li>
  );
}
