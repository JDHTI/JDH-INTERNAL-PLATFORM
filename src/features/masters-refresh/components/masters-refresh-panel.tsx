"use client";

import { CloudOff, Loader2, RefreshCcw } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Alert } from "@/shared/components/ui/alert";
import { Badge, type BadgeTone } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { errorMessage } from "@/shared/lib/api-client";

import { useMastersRefresh, useMastersRefreshPermissions, useRunMastersRefresh } from "../hooks/use-masters-refresh";
import type { MasterCard, MasterKey, MasterRefresh, RefreshStatus } from "../types/masters-refresh.types";

const dateTime = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
const when = (value: string | null | undefined) => (value ? dateTime.format(new Date(value)) : "—");

/** «6 min», «1 h 12 min», «45 s». */
function duration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return "—";
  const total = Math.round(Number(seconds));
  if (total < 60) return `${total} s`;
  const minutes = Math.round(total / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const STATUS: Record<RefreshStatus, { label: string; tone: BadgeTone }> = {
  esperando: { label: "Esperando a Clientes", tone: "neutral" },
  en_cola: { label: "En cola en el DWH", tone: "info" },
  corriendo: { label: "Actualizando", tone: "info" },
  exitosa: { label: "Exitosa", tone: "success" },
  fallida: { label: "Fallida", tone: "danger" },
};

const PHASES: Record<string, string> = {
  extraccion: "extracción",
  transformacion: "transformación",
  publicacion: "publicación",
  cierre: "cierre",
};

function StatusBadge({ refresh, phase }: { refresh: MasterRefresh; phase?: string | null }) {
  const look = STATUS[refresh.status] ?? { label: refresh.status, tone: "neutral" as const };
  const step = refresh.status === "corriendo" && phase ? PHASES[phase] ?? phase : null;
  return (
    <Badge tone={look.tone}>
      {refresh.status === "corriendo" || refresh.status === "en_cola" || refresh.status === "esperando" ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : null}
      {look.label}
      {step && `: ${step}`}
    </Badge>
  );
}

/**
 * «Actualización de maestros»: Clientes and Productos rebuilt in the DWH on demand. Each one runs
 * in the background and the bell tells whoever launched it when it ends; meanwhile the portal
 * keeps showing the data it had. The API runs Clientes before Productos and makes Productos wait,
 * so nothing is queued here.
 */
export default function MastersRefreshPanel() {
  const permissions = useMastersRefreshPermissions();
  const overview = useMastersRefresh();
  const run = useRunMastersRefresh();
  const canManage = permissions.data?.can_manage === true;

  if (overview.isPending) return <TableSkeleton rows={4} label="Cargando el estado de los maestros" />;
  if (overview.isError) {
    return (
      <StatePanel
        icon={CloudOff}
        tone="danger"
        title="No se pudo leer el estado de los maestros"
        action={
          <Button variant="outline" onClick={() => void overview.refetch()}>
            Reintentar
          </Button>
        }
      >
        {errorMessage(overview.error)}
      </StatePanel>
    );
  }

  const data = overview.data;
  const ready = data.configured && data.enabled;
  const idle = data.masters.filter((card) => card.current === null).map((card) => card.key);
  const launching = run.isPending ? (run.variables ?? []) : [];

  const launch = (masters: MasterKey[]) =>
    run.mutate(masters, {
      onSuccess: (result) => {
        for (const outcome of result.outcomes) {
          const label = data.masters.find((card) => card.key === outcome.master)?.label ?? outcome.master;
          if (outcome.message) toast.info(`${label}: ${outcome.message}`);
          else toast.success(`${label}: actualización lanzada. Te avisamos en la campana cuando termine.`);
        }
      },
      onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
    });

  return (
    <div className="space-y-6">
      {!data.configured ? (
        <Alert severity="warning">El API no tiene configurada la conexión con el DWH: por ahora no se puede lanzar ninguna actualización.</Alert>
      ) : !data.enabled ? (
        <Alert>El proceso está apagado en el API: por ahora no se puede lanzar ninguna actualización.</Alert>
      ) : null}
      {data.warning && <Alert severity="warning">{data.warning}</Alert>}

      <section aria-labelledby="masters-refresh-cards" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 id="masters-refresh-cards" className="text-base font-semibold">Maestros</h2>
            <p className="max-w-prose text-[13px] text-text-secondary">
              Mientras se actualizan, el portal sigue mostrando los datos anteriores. Productos espera a que termine
              Clientes.
            </p>
          </div>
          {canManage && (
            <Button
              onClick={() => launch(idle)}
              disabled={!ready || idle.length < data.masters.length || run.isPending}
              title={idle.length < data.masters.length ? "Ya hay una actualización en curso: lanza el otro desde su tarjeta." : undefined}
              className="max-md:h-11"
            >
              {run.isPending && launching.length > 1 ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCcw aria-hidden="true" />}
              Actualizar ambos
            </Button>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {data.masters.map((card) => (
            <Card
              key={card.key}
              card={card}
              canManage={canManage}
              disabled={!ready || run.isPending}
              launching={launching.includes(card.key) && launching.length === 1}
              onLaunch={() => launch([card.key])}
            />
          ))}
        </div>
      </section>

      <History history={data.history} />
    </div>
  );
}

function Card({
  card,
  canManage,
  disabled,
  launching,
  onLaunch,
}: {
  card: MasterCard;
  canManage: boolean;
  disabled: boolean;
  launching: boolean;
  onLaunch: () => void;
}) {
  const current = card.current;
  const lastSuccess = card.dwh?.ultima_actualizacion_exitosa ?? card.last_success?.data_ready_at ?? card.last_success?.finished_at ?? null;
  const typical = card.dwh?.duracion_tipica_s ?? card.typical_minutes * 60;
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4" aria-labelledby={`master-${card.key}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3 id={`master-${card.key}`} className="font-semibold">{card.label}</h3>
          <p className="text-[13px] text-text-secondary">{card.description}</p>
        </div>
        {current ? (
          <StatusBadge refresh={current} phase={card.dwh?.fase} />
        ) : card.last ? (
          <StatusBadge refresh={card.last} />
        ) : null}
      </div>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="text-text-secondary">Última actualización exitosa</dt>
        <dd className="tabular-nums">{when(lastSuccess)}</dd>
        <dt className="text-text-secondary">Duración típica</dt>
        <dd className="tabular-nums">{duration(typical)}</dd>
        {current && (
          <>
            <dt className="text-text-secondary">Lanzada por</dt>
            <dd className="min-w-0 break-words">
              {current.requested_by}, {when(current.requested_at)}
              {current.joined && <span className="block text-[13px] text-text-secondary">Se unió a una actualización que ya corría en el DWH.</span>}
            </dd>
          </>
        )}
      </dl>

      {current && card.dwh?.detalle && <p className="text-[13px] text-text-secondary">{card.dwh.detalle}</p>}
      {!current && card.waits_for && (
        <p className="text-[13px] text-text-secondary">
          Clientes se está actualizando: si lanzas {card.label} ahora, espera a que termine.
        </p>
      )}
      {!current && card.last?.status === "fallida" && card.last.error && (
        <p className="text-[13px] text-danger">Último error: {card.last.error}</p>
      )}
      {card.dwh_error && <p className="text-[13px] text-warning">No se pudo leer el estado en el DWH: {card.dwh_error}</p>}

      {canManage && (
        <div className="mt-auto pt-1">
          <Button
            variant="outline"
            onClick={onLaunch}
            disabled={disabled || current !== null}
            title={current ? "Ya se está actualizando." : undefined}
            className="max-md:h-11"
          >
            {launching ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCcw aria-hidden="true" />}
            Actualizar {card.label}
          </Button>
        </div>
      )}
    </article>
  );
}

const headClass = "bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary";

function History({ history }: { history: MasterRefresh[] }) {
  return (
    <section aria-labelledby="masters-refresh-history" className="space-y-2">
      <h2 id="masters-refresh-history" className="text-base font-semibold">Historial</h2>
      {history.length === 0 ? (
        <p className="text-sm text-text-secondary">Aún no se ha lanzado ninguna actualización desde la plataforma.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-max text-left text-sm">
            <caption className="sr-only">Las últimas actualizaciones lanzadas, la más reciente primero</caption>
            <thead className={headClass}>
              <tr>
                <th scope="col" className="px-3 py-2">Maestro</th>
                <th scope="col" className="px-3 py-2">Lanzada por</th>
                <th scope="col" className="px-3 py-2">Solicitada</th>
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2 text-right">Duración</th>
                <th scope="col" className="px-3 py-2">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((refresh) => (
                <tr key={refresh.id} className="align-top">
                  <td className="px-3 py-2 font-medium">{refresh.master_label}</td>
                  <td className="px-3 py-2">{refresh.requested_by}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{when(refresh.requested_at)}</td>
                  <td className="px-3 py-2">
                    <StatusBadge refresh={refresh} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{duration(refresh.duration_s)}</td>
                  <td className="max-w-sm px-3 py-2 text-[13px] text-danger">{refresh.error ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
