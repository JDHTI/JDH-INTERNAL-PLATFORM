"use client";

import Link from "next/link";

import SyncControl from "@/shared/components/sync-control";
import { InfoPopover } from "@/shared/components/ui/info-popover";

import { useProductSync, useStartProductSync } from "../hooks/use-commercial-masters";
import type { ProductSyncRun } from "../types/commercial-master.types";

const dateTime = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
const count = new Intl.NumberFormat("es-CO");
const when = (value: string | null) => (value ? dateTime.format(new Date(value)) : "");

const DONE = {
  success: (run: ProductSyncRun) => {
    const { products, deactivated } = run;
    const copied = products === null ? "Productos actualizados" : `${count.format(products)} ${products === 1 ? "producto actualizado" : "productos actualizados"}`;
    const gone = deactivated ? ` ${count.format(deactivated)} ${deactivated === 1 ? "quedó inactivo" : "quedaron inactivos"}: el DWH ya no los trae.` : "";
    return `${copied}.${gone}`;
  },
  failure: (run: ProductSyncRun) => `No se pudieron actualizar los productos: ${run.error ?? "sin detalle"}`,
};

/**
 * «Actualizar productos» (API #238): copies to the platform what the DWH has now, in the
 * background. The master, its filters and the suppliers read again when a copy ends, whoever
 * started it. Whoever does not manage the masters only sees when it was last updated.
 */
export default function ProductSync({
  canManage,
  refreshHref,
}: {
  canManage: boolean;
  /** «Actualización de maestros», only for whoever may open it. */
  refreshHref?: string;
}) {
  const latest = useProductSync();
  const start = useStartProductSync();
  return (
    <SyncControl
      run={latest.data ?? null}
      start={start}
      canManage={canManage}
      label="Actualizar productos"
      runningLabel="Actualizando…"
      liveName="Actualización de productos"
      watching="Actualizando productos…"
      help={
        <InfoPopover label="Qué trae «Actualizar productos»" iconOnly>
          Trae los productos que el DWH tiene ahora. Si el producto se acaba de crear en SIESA, usa{" "}
          {refreshHref ? (
            <Link href={refreshHref} className="font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Actualización de maestros
            </Link>
          ) : (
            "Actualización de maestros"
          )}
          .
        </InfoPopover>
      }
      // The API answers only the latest run: after a failed one there is no date of a good one.
      last={(run) => (run.status === "failed" ? null : `Productos actualizados: ${when(run.finished_at)}`)}
      failed={(run) => `La última actualización falló${run.finished_at ? ` (${when(run.finished_at)})` : ""}: ${run.error ?? "sin detalle"}`}
      done={DONE}
    />
  );
}
