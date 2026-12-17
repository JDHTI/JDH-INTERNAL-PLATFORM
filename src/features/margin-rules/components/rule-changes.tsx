"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, History } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";

import {
  SCOPE_LABELS,
  actorName,
  channelLabel,
  describeSupplierMargins,
  formatCount,
  formatMargin,
  formatMoment,
  supplierLabel,
} from "../lib/format";
import type { MarginChannel, MarginRuleChange, MarginScope } from "../types/margin-rules.types";

/** The rest of the 50 the API sends open on demand. */
const FIRST_CHANGES = 10;

const text = (value: unknown) => (typeof value === "string" ? value : null);

/** «Proveedor 930 · Grupo Sirope · Todos · 28 %». */
function describeException(state: Record<string, unknown>, supplierNames: Map<string, string | null>): string {
  const code = text(state.supplier_code);
  const scope = text(state.scope) as MarginScope | null;
  const parts = [
    code ? supplierLabel(code, supplierNames.get(code)) : "General",
    `${scope ? SCOPE_LABELS[scope] : "—"} ${text(state.value) ?? ""}`.trim(),
    channelLabel(text(state.channel) as MarginChannel | null),
    formatMargin(text(state.margin)),
  ];
  return parts.join(" · ");
}

function Line({ change, supplierNames }: { change: MarginRuleChange; supplierNames: Map<string, string | null> }) {
  const { before, after } = change;
  if (change.entity === "activacion") return <p className="font-medium">Reglas activadas</p>;
  if (change.entity === "recalculo") {
    const changed = typeof after?.changed === "number" ? after.changed : null;
    return (
      <>
        <p className="font-medium">Recálculo de márgenes</p>
        <p className="text-[13px]">{changed === null ? "Márgenes recalculados." : `${formatCount(changed)} productos cambiaron de margen.`}</p>
      </>
    );
  }
  if (change.entity === "proveedor") {
    const name = supplierLabel(change.ref, text(after?.supplier_name) ?? text(before?.supplier_name) ?? supplierNames.get(change.ref));
    return (
      <>
        <p className="font-medium">
          {name} <span className="font-mono text-xs font-normal text-text-secondary">· Código {change.ref}</span>
        </p>
        <Transition
          created={before === null}
          removed={after === null}
          before={before ? describeSupplierMargins(before) : ""}
          after={after ? describeSupplierMargins(after) : ""}
          createdLabel="Configurado: "
          removedLabel="Quitado. Tenía: "
        />
      </>
    );
  }
  // An exception removed stays with `is_active: false`.
  const removed = after !== null && after.is_active === false;
  return (
    <>
      <p className="font-medium">Excepción</p>
      <Transition
        created={before === null}
        removed={removed}
        before={before ? describeException(before, supplierNames) : ""}
        after={after ? describeException(after, supplierNames) : ""}
        createdLabel="Agregada: "
        removedLabel="Quitada. Era: "
      />
    </>
  );
}

function Transition({
  created,
  removed,
  before,
  after,
  createdLabel,
  removedLabel,
}: {
  created: boolean;
  removed: boolean;
  before: string;
  after: string;
  createdLabel: string;
  removedLabel: string;
}) {
  return (
    <p className="text-[13px]">
      {created ? (
        <>
          <span className="text-text-secondary">{createdLabel}</span>
          {after}
        </>
      ) : removed ? (
        <>
          <span className="text-text-secondary">{removedLabel}</span>
          {before}
        </>
      ) : (
        <>
          <span className="text-text-secondary">{before}</span>
          <span aria-hidden="true"> → </span>
          <span className="sr-only"> pasó a </span>
          <span>{after}</span>
        </>
      )}
    </p>
  );
}

/** The latest 50 changes to suppliers and exceptions, the recomputes that changed something and the activation. */
export default function RuleChanges({ changes, supplierNames }: { changes: MarginRuleChange[]; supplierNames: Map<string, string | null> }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? changes : changes.slice(0, FIRST_CHANGES);
  return (
    <section aria-labelledby="margin-rules-history" className="space-y-3">
      <h2 id="margin-rules-history" className="text-base font-semibold">
        Historial
      </h2>
      {changes.length === 0 ? (
        <StatePanel icon={History} title="Sin cambios todavía">
          Cada cambio de un proveedor o de una excepción quedará aquí, con quién lo hizo.
        </StatePanel>
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
          {shown.map((change) => (
            <li key={change.id} className="grid gap-1 px-3 py-2.5 text-sm md:grid-cols-[11rem_minmax(0,1fr)] md:gap-4">
              <div className="text-[13px] text-text-secondary">
                <span className="block tabular-nums">{formatMoment(change.at)}</span>
                <span className="block truncate">{actorName(change.actor)}</span>
              </div>
              <div className="min-w-0 space-y-0.5">
                <Line change={change} supplierNames={supplierNames} />
              </div>
            </li>
          ))}
        </ol>
      )}
      {changes.length > FIRST_CHANGES && (
        <Button variant="ghost" size="sm" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
          {expanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {expanded ? "Ver menos" : `Ver los ${changes.length} cambios`}
        </Button>
      )}
    </section>
  );
}
