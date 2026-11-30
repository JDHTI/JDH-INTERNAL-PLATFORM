"use client";

import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudOff, GraduationCap, Lock, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";

import { useCreateRoute, useRoutes, useTrainingOptions, useTrainingPermissions } from "../hooks/use-training";
import { formatDay } from "../lib/format";
import { routeHref, type TrainingScope } from "../lib/scope";
import RouteFormDialog from "./route-form-dialog";

export function LoadError({ error, onRetry, subject }: { error: Error; onRetry: () => void; subject: string }) {
  return (
    <StatePanel
      icon={CloudOff}
      tone="danger"
      title={`No se pudo cargar ${subject}`}
      action={
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Reintentar
        </Button>
      }
    >
      {errorMessage(error)}
    </StatePanel>
  );
}

/**
 * The list of routes, each one opening in its editor. In an area, the routes
 * it owns; in «Gestión de formación», every area's, with the owner shown.
 * Only managers create; the rest read the list.
 */
export default function TrainingScreen({ scope }: { scope: TrainingScope }) {
  const router = useRouter();
  const isGlobal = scope.kind === "global";
  const permissions = useTrainingPermissions(scope);
  const canRead = permissions.data?.can_read === true;
  const canManage = permissions.data?.can_manage === true;
  const routes = useRoutes(scope, canRead);
  const options = useTrainingOptions(scope, canManage);
  const create = useCreateRoute(scope);
  const [creating, setCreating] = useState(false);

  if (permissions.isPending || (canRead && routes.isPending)) {
    return <div className="h-64 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las rutas de formación" />;
  }
  if (permissions.isError) {
    return <LoadError error={permissions.error} onRetry={() => void permissions.refetch()} subject="tus permisos de las rutas" />;
  }
  if (!canRead) {
    return (
      <StatePanel icon={Lock} title="No tienes acceso a las rutas de formación">
        {isGlobal ? "Tu rol no incluye la gestión de formación. Pídela a TI." : "Tu rol en el área no incluye este módulo. Pídelo al líder del área."}
      </StatePanel>
    );
  }
  if (routes.isError) {
    return <LoadError error={routes.error} onRetry={() => void routes.refetch()} subject="las rutas de formación" />;
  }

  const list = routes.data ?? [];

  return (
    <section aria-labelledby="training-routes" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-1">
          <h2 id="training-routes" className="text-base font-semibold">
            {isGlobal ? "Rutas de todas las áreas" : "Rutas del área"}
          </h2>
          <p className="max-w-prose text-[13px] text-text-secondary">
            Cada persona ve sus rutas en Inducción, después del SIG. Los pasos apuntan a documentos del gestor documental del área dueña: no se copian.
          </p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => setCreating(true)} className="max-md:h-11">
            <Plus aria-hidden="true" /> Nueva ruta
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <StatePanel icon={GraduationCap} title={isGlobal ? "Todavía no hay rutas" : "El área todavía no tiene rutas"}>
          {canManage ? "Crea la primera con «Nueva ruta»." : "Cuando se cree una, aparecerá aquí."}
        </StatePanel>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <caption className="sr-only">Rutas de formación</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2">Ruta</th>
                {isGlobal && <th scope="col" className="px-3 py-2">Área dueña</th>}
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2">La siguen</th>
                <th scope="col" className="px-3 py-2 text-right">Pasos</th>
                <th scope="col" className="px-3 py-2">Actualizada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((route) => (
                <tr key={route.id}>
                  <td className="max-w-80 px-3 py-2">
                    <Link
                      href={routeHref(scope, route.id) as Route}
                      className="font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {route.title}
                    </Link>
                    <span className="block text-[13px] text-text-secondary">
                      {route.section_count} {route.section_count === 1 ? "tramo" : "tramos"}
                    </span>
                  </td>
                  {isGlobal && <td className="px-3 py-2 text-[13px]">{route.owner_area?.name ?? "—"}</td>}
                  <td className="px-3 py-2">
                    <Badge tone={route.published ? "success" : "neutral"}>{route.published ? "Publicada" : "Borrador"}</Badge>
                  </td>
                  <td className="px-3 py-2 text-[13px]">
                    {route.audience.map((item) => item.name).join(", ")}
                    {route.assignee_count > 0 && (
                      <span className="block text-text-secondary">
                        + {route.assignee_count} {route.assignee_count === 1 ? "persona asignada" : "personas asignadas"}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{route.step_count}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-[13px] text-text-secondary">{formatDay(route.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canManage && (
        <RouteFormDialog
          open={creating}
          onOpenChange={setCreating}
          scope={scope}
          route={null}
          options={options.data}
          isPending={create.isPending}
          onSubmit={async (input) => {
            const route = await create.mutateAsync(input);
            toast.success("Ruta creada. Agrégale tramos y pasos, y publícala cuando esté lista.");
            setCreating(false);
            router.push(routeHref(scope, route.id) as Route);
          }}
        />
      )}
    </section>
  );
}
