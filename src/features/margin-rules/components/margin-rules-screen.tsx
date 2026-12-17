"use client";

import { useMemo, useState } from "react";
import { CloudOff, Lock, Power, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { InfoPopover } from "@/shared/components/ui/info-popover";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { errorMessage } from "@/shared/lib/api-client";

import { useMarginRules, useMarginRulesPermissions, useRecompute } from "../hooks/use-margin-rules";
import { formatCount, recomputeMessage } from "../lib/format";
import ActivateDialog from "./activate-dialog";
import ExceptionDialog, { type ExceptionTarget } from "./exception-dialog";
import ExceptionsTab from "./exceptions-tab";
import RuleChanges from "./rule-changes";
import SupplierDialog, { type SupplierTarget } from "./supplier-dialog";
import SuppliersImportDialog from "./suppliers-import-dialog";
import SuppliersTab from "./suppliers-tab";
import UnconfiguredTab from "./unconfigured-tab";

type Tab = "proveedores" | "excepciones" | "sin-configurar";

function LoadError({ error, onRetry, subject }: { error: Error; onRetry: () => void; subject: string }) {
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

/** Which rule wins, in the words of docs/reglas/ajuste-margenes.md (API). */
function PriorityHelp() {
  return (
    <InfoPopover label="Qué regla gana" title="Qué regla gana">
      <div className="space-y-2 text-[13px]">
        <ol className="list-decimal space-y-0.5 pl-5">
          <li>Excepción por referencia.</li>
          <li>Excepción del proveedor: grupo, luego subcategoría, luego categoría.</li>
          <li>Excepción general: grupo, luego subcategoría, luego categoría.</li>
          <li>Margen del proveedor.</li>
        </ol>
        <p>En cada paso, la del canal le gana a la de «Todos». Market solo sale del proveedor.</p>
        <p>Si el proveedor no tiene margen, el producto queda sin margen aunque una excepción lo cumpla.</p>
      </div>
    </InfoPopover>
  );
}

/**
 * «Ajuste de márgenes» (API #222): each product's margin comes from its supplier's margin by channel,
 * corrected by exceptions. The permissions come first (open: false, not a 403); without
 * `can_manage` everything is read-only.
 */
export default function MarginRulesScreen() {
  const permissions = useMarginRulesPermissions();
  const canRead = permissions.data?.can_read === true;
  const rules = useMarginRules(canRead);
  const recompute = useRecompute();
  const [tab, setTab] = useState<Tab>("proveedores");
  const [supplier, setSupplier] = useState<SupplierTarget | null>(null);
  const [exception, setException] = useState<ExceptionTarget | null>(null);
  const [importing, setImporting] = useState(false);
  const [activating, setActivating] = useState(false);

  const data = rules.data;
  const supplierNames = useMemo(() => {
    const names = new Map<string, string | null>();
    for (const item of data?.unconfigured ?? []) if (item.supplier_code) names.set(item.supplier_code, item.supplier_name);
    for (const item of data?.suppliers ?? []) names.set(item.supplier_code, item.supplier_name);
    return names;
  }, [data]);

  if (permissions.isPending || (canRead && rules.isPending)) {
    return <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando el ajuste de márgenes" />;
  }
  if (permissions.isError) {
    return <LoadError error={permissions.error} onRetry={() => void permissions.refetch()} subject="tus permisos del ajuste de márgenes" />;
  }
  if (!canRead) {
    return (
      <StatePanel icon={Lock} title="No tienes acceso al ajuste de márgenes">
        Tu rol en el área no incluye este módulo. Pídelo al líder del área.
      </StatePanel>
    );
  }
  if (!data) {
    return <LoadError error={rules.error ?? new Error("Sin datos")} onRetry={() => void rules.refetch()} subject="el ajuste de márgenes" />;
  }

  const canManage = data.can_manage && permissions.data?.can_manage === true;
  const unconfiguredProducts = data.unconfigured.reduce((sum, item) => sum + item.active_products, 0);
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "proveedores", label: "Proveedores", count: data.suppliers.length },
    { key: "excepciones", label: "Excepciones", count: data.exceptions.length },
    { key: "sin-configurar", label: "Sin configurar", count: data.unconfigured.length },
  ];

  return (
    <div className="space-y-6">
      {!data.is_live && (
        <Alert severity="warning">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-0 flex-1">
              <span className="font-semibold">Las reglas aún no están activas:</span> los cambios se guardan pero ningún producto cambia de
              margen. Carga los proveedores, revisa y activa.
            </p>
            {canManage && (
              <Button size="sm" onClick={() => setActivating(true)} className="max-md:h-11">
                <Power aria-hidden="true" /> Activar reglas
              </Button>
            )}
          </div>
        </Alert>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border">
          <div role="tablist" aria-label="Ajuste de márgenes" className="-mb-px flex flex-wrap">
            {tabs.map((item) => (
              <ViewTab key={item.key} selected={tab === item.key} onSelect={() => setTab(item.key)} controls="margin-rules-panel">
                {item.label}
                <span className="ml-1.5 text-xs tabular-nums text-text-secondary">{formatCount(item.count)}</span>
              </ViewTab>
            ))}
          </div>
          <div className="flex items-center gap-1 pb-1.5">
            {canManage && data.is_live && (
              <Button
                variant="ghost"
                size="sm"
                disabled={recompute.isPending}
                onClick={() =>
                  recompute.mutate(undefined, {
                    onSuccess: (report) => toast.success(recomputeMessage(report)),
                    onError: (failure) => toast.error(errorMessage(failure)),
                  })
                }
              >
                <RefreshCw className={recompute.isPending ? "animate-spin motion-reduce:animate-none" : undefined} aria-hidden="true" />
                Recalcular ahora
              </Button>
            )}
            <PriorityHelp />
          </div>
        </div>

        <div id="margin-rules-panel" role="tabpanel">
          {tab === "proveedores" && (
            <SuppliersTab suppliers={data.suppliers} canManage={canManage} onEdit={setSupplier} onImport={() => setImporting(true)} />
          )}
          {tab === "excepciones" && (
            <ExceptionsTab exceptions={data.exceptions} supplierNames={supplierNames} canManage={canManage} onEdit={setException} />
          )}
          {tab === "sin-configurar" && <UnconfiguredTab unconfigured={data.unconfigured} canManage={canManage} onConfigure={setSupplier} />}
        </div>
        {tab !== "sin-configurar" && unconfiguredProducts > 0 && (
          <p className="text-[13px] text-text-secondary">
            {formatCount(unconfiguredProducts)} productos activos son de proveedores sin margen.{" "}
            <button type="button" onClick={() => setTab("sin-configurar")} className="rounded-sm font-medium text-text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Ver «Sin configurar»
            </button>
          </p>
        )}
      </div>

      <RuleChanges changes={data.changes} supplierNames={supplierNames} />

      <SupplierDialog target={supplier} onClose={() => setSupplier(null)} />
      <ExceptionDialog target={exception} supplierNames={supplierNames} onClose={() => setException(null)} />
      <SuppliersImportDialog open={importing} onClose={() => setImporting(false)} />
      <ActivateDialog open={activating} onClose={() => setActivating(false)} />
    </div>
  );
}
