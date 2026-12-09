"use client";

import { useId, useState } from "react";
import { CloudOff, History, Loader2, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";

import { formatDay, formatMoment, fromInputText, toInputText } from "@/features/cost-settings/lib/format";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { errorMessage } from "@/shared/lib/api-client";

import { useCostCriteria, useSaveCostCriteria } from "../hooks/use-costs";
import { formatThreshold } from "../lib/format";
import type { CostCriterion, CostCriterionChange, CostPermissions } from "../types/costs.types";

const decimals = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const count = new Intl.NumberFormat("es-CO");

/** A fraction as a percentage: 0.01 → «1 %». */
const percent = (value: string | number) => {
  const number = Number(value);
  return Number.isFinite(number) ? `${decimals.format(Number((number * 100).toFixed(6)))} %` : "—";
};

const formatCriterion = (value: string | number) => formatThreshold(String(value));

/** Why a typed value is refused, or null when it fits. */
function criterionError(text: string, criterion: CostCriterion): string | null {
  const value = fromInputText(text);
  if (value === null) return "Escribe el porcentaje, por ejemplo 1 o 0,5.";
  if (value < Number(criterion.minimum) || value > Number(criterion.maximum)) return `Entre ${percent(criterion.minimum)} y ${percent(criterion.maximum)}.`;
  return null;
}

/**
 * Abastecimiento's «Ajuste de criterios»: the rules Costos runs with, editable without a deploy.
 * Today the entries' novelty threshold: an entry within it of its quotation, up or down, is
 * correct. Saving a new one moves the saved novelties to the side they now fall on, and the toast
 * says how many. BI's cost increment shows read only, since a notice may add it.
 */
export default function CostsCriteriaView({ permissions }: { permissions: CostPermissions }) {
  const query = useCostCriteria();
  const save = useSaveCostCriteria();
  const noteId = useId();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (query.isPending) return <div className="h-80 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el ajuste de criterios" />;
  if (query.isError) {
    return (
      <StatePanel
        icon={CloudOff}
        tone="danger"
        title="No se pudo cargar el ajuste de criterios"
        action={
          <Button variant="outline" onClick={() => query.refetch()}>
            <RefreshCw aria-hidden="true" /> Reintentar
          </Button>
        }
      >
        {errorMessage(query.error)}
      </StatePanel>
    );
  }

  const data = query.data;
  const canManage = data.can_manage && permissions.modules["configuracion-costos"]?.can_manage === true;
  const errors = Object.fromEntries(
    data.parameters.flatMap((criterion) => {
      const text = drafts[criterion.key];
      const problem = text === undefined ? null : criterionError(text, criterion);
      return problem ? [[criterion.key, problem]] : [];
    })
  );
  const changed = Object.fromEntries(
    data.parameters.flatMap((criterion) => {
      const text = drafts[criterion.key];
      if (text === undefined || errors[criterion.key]) return [];
      const value = fromInputText(text);
      return value !== null && value !== Number(criterion.value) ? [[criterion.key, value]] : [];
    })
  ) as Record<string, number>;
  const changedCount = Object.keys(changed).length;
  const hasErrors = Object.keys(errors).length > 0;

  const discard = () => {
    setDrafts({});
    setNote("");
    setError(null);
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (changedCount === 0 || hasErrors) return;
    setError(null);
    save.mutate(
      { values: changed, note: note.trim() || null },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.reclassified > 0
              ? `Se guardó el umbral. Se reclasificaron ${count.format(saved.reclassified)} ${saved.reclassified === 1 ? "novedad" : "novedades"}.`
              : "Se guardó el umbral. Ninguna novedad cambió de lado."
          );
          discard();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="cost-criteria" className="space-y-3">
        <div className="space-y-1">
          <h2 id="cost-criteria" className="text-base font-semibold">
            Criterios de Costos
          </h2>
          <p className="text-[13px] text-text-secondary">Aplican desde que se guardan: las entradas y las novedades se leen otra vez con ellos.</p>
        </div>
        <form onSubmit={submit} noValidate className="space-y-3">
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.parameters.map((criterion) => (
              <CriterionCard
                key={criterion.key}
                criterion={criterion}
                canManage={canManage}
                text={drafts[criterion.key]}
                error={errors[criterion.key] ?? null}
                disabled={save.isPending}
                onChange={(text) => setDrafts((current) => ({ ...current, [criterion.key]: text }))}
              />
            ))}
            {data.general_increment !== null && (
              <li className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold">Incremento de costo de listas Generales</h3>
                  <p className="text-[13px] text-text-secondary">
                    Lo fija BI en su Ajuste de criterios. Es el que un comunicado de alzas puede sumar a sus precios.
                  </p>
                </div>
                <p className="mt-auto text-lg font-semibold tabular-nums">{percent(data.general_increment)}</p>
                <p className="text-xs text-text-secondary">Solo lectura</p>
              </li>
            )}
          </ul>

          {canManage && (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-end">
              <div className="min-w-0 flex-1 space-y-1.5">
                <label htmlFor={noteId} className="block text-[13px] font-medium">
                  Nota del cambio <span className="font-normal text-text-secondary">(opcional)</span>
                </label>
                <Input
                  id={noteId}
                  value={note}
                  maxLength={500}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Por qué se ajusta"
                  disabled={save.isPending}
                  className="max-md:h-11"
                />
              </div>
              <div className="flex gap-2">
                {(changedCount > 0 || hasErrors) && (
                  <Button variant="ghost" onClick={discard} disabled={save.isPending} className="max-md:h-11">
                    Descartar
                  </Button>
                )}
                <Button type="submit" disabled={changedCount === 0 || hasErrors || save.isPending} className="max-md:h-11">
                  {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />} Guardar cambios
                </Button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </form>
      </section>

      <Changes changes={data.changes} parameters={data.parameters} />
    </div>
  );
}

function CriterionCard({
  criterion,
  canManage,
  text,
  error,
  disabled,
  onChange,
}: {
  criterion: CostCriterion;
  canManage: boolean;
  /** Undefined while untouched. */
  text: string | undefined;
  error: string | null;
  disabled: boolean;
  onChange: (text: string) => void;
}) {
  const inputId = useId();
  const typed = text !== undefined ? fromInputText(text) : null;
  const edited = typed !== null && !error && typed !== Number(criterion.value);
  const range = `Entre ${percent(criterion.minimum)} y ${percent(criterion.maximum)}.`;

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
      <div className="space-y-0.5">
        <h3 className="text-sm font-semibold">{criterion.label}</h3>
        <p className="text-[13px] text-text-secondary">{criterion.description}</p>
      </div>
      <div className="mt-auto space-y-1.5">
        <p className="text-lg font-semibold tabular-nums">{formatCriterion(criterion.value)}</p>
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
          {criterion.is_default ? (
            <Badge tone="neutral" className="px-1.5 py-0 text-xs">
              Por defecto
            </Badge>
          ) : (
            <span>
              Ajustado{criterion.updated_by ? ` por ${criterion.updated_by}` : ""}
              {criterion.updated_at ? ` el ${formatDay(criterion.updated_at)}` : ""} · por defecto {formatCriterion(criterion.default)}
            </span>
          )}
        </p>
        {canManage && (
          <div className="space-y-1">
            <label htmlFor={inputId} className="block text-[13px] font-medium">
              Nuevo umbral, en porcentaje
            </label>
            <div className="relative">
              <Input
                id={inputId}
                inputMode="decimal"
                value={text ?? toInputText(String(criterion.value))}
                onChange={(event) => onChange(event.target.value)}
                disabled={disabled}
                aria-invalid={error ? true : undefined}
                aria-describedby={`${inputId}-help`}
                className="pr-7 tabular-nums max-md:h-11"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-text-secondary" aria-hidden="true">
                %
              </span>
            </div>
            <p id={`${inputId}-help`} className={error ? "text-[13px] text-danger" : "text-[13px] text-text-secondary"}>
              {error ?? (edited ? `Quedará en ${formatCriterion(typed)}. ${range} Las novedades guardadas se reclasifican al guardar.` : range)}
            </p>
          </div>
        )}
      </div>
    </li>
  );
}

/** A criterion's value as it stood: `{value, default?}`. */
function describe(state: unknown): string {
  if (state === null || state === undefined) return "—";
  const wrapped = typeof state === "object" && "value" in (state as object) ? (state as { value: unknown; default?: unknown }) : null;
  const raw = wrapped ? wrapped.value : state;
  const text = typeof raw === "string" || typeof raw === "number" ? formatCriterion(raw) : JSON.stringify(raw);
  return wrapped?.default === true ? `${text} (por defecto)` : text;
}

function Changes({ changes, parameters }: { changes: CostCriterionChange[]; parameters: CostCriterion[] }) {
  const labels = new Map(parameters.map((criterion) => [criterion.key, criterion.label]));
  return (
    <section aria-labelledby="cost-criteria-history" className="space-y-3">
      <h2 id="cost-criteria-history" className="text-base font-semibold">
        Historial
      </h2>
      {changes.length === 0 ? (
        <StatePanel icon={History} title="Sin cambios todavía">
          Cada ajuste de un criterio quedará aquí, con quién lo hizo y por qué.
        </StatePanel>
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
          {changes.map((change) => (
            <li key={change.id} className="grid gap-1 px-3 py-2.5 text-sm md:grid-cols-[11rem_minmax(0,1fr)] md:gap-4">
              <div className="text-[13px] text-text-secondary">
                <span className="block tabular-nums">{formatMoment(change.at)}</span>
                <span className="block">{change.actor ?? "—"}</span>
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium">{labels.get(change.ref) ?? change.ref}</p>
                <p className="text-[13px]">
                  <span className="text-text-secondary">{describe(change.before)}</span>
                  <span aria-hidden="true"> → </span>
                  <span className="sr-only"> pasó a </span>
                  <span>{describe(change.after)}</span>
                </p>
                {change.note && <p className="text-[13px] text-text-secondary">«{change.note}»</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
