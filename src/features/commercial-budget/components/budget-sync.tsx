"use client";

import SyncControl from "@/shared/components/sync-control";

import { useBudgetSync, useStartSync } from "../hooks/use-commercial-budget";
import { formatMoment } from "../lib/format";
import type { SyncRun } from "../types/commercial-budget.types";

/** «N meses», for the end of a run. */
const monthsText = (run: SyncRun) => `${run.months.length} ${run.months.length === 1 ? "mes" : "meses"}`;

/** Who ran it: the person on a manual run, «automática» when it ran by itself. */
const whoText = (run: SyncRun) => (run.trigger === "manual" ? (run.triggered_by ?? "manual") : "automática");

const DONE = {
  success: (run: SyncRun) => {
    const pending = run.pending.length;
    return `Ventas sincronizadas: ${monthsText(run)}.${
      pending > 0 ? ` Faltan ${pending} ${pending === 1 ? "mes" : "meses"} de historia; se copian en las próximas sincronizaciones.` : ""
    }`;
  },
  failure: (run: SyncRun) => `La sincronización falló: ${run.error ?? "sin detalle"}.`,
};

/**
 * «Sincronizar ventas» (API #139). The board reloads when a run ends, whoever started it
 * (`useBudgetSync`). Next to the button, the last finished sync and who ran it.
 */
export default function BudgetSync({ canManage }: { canManage: boolean }) {
  const latest = useBudgetSync();
  const start = useStartSync();
  return (
    <SyncControl
      run={latest.data ?? null}
      start={start}
      canManage={canManage}
      label="Sincronizar ventas"
      runningLabel="Sincronizando…"
      liveName="Sincronización de ventas"
      title="Copia del DWH el maestro de vendedores y las ventas del mes en curso, el anterior y la historia que falte. Corre en segundo plano: puedes seguir trabajando."
      last={(run) => `Última sincronización: ${formatMoment(run.finished_at)}, ${whoText(run)}`}
      failed={(run) => `Falló: ${run.error ?? "sin detalle"}`}
      done={DONE}
    />
  );
}
