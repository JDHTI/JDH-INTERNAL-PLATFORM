"use client";

import { CircleCheck, Settings2 } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";

import { formatCount, supplierLabel } from "../lib/format";
import type { UnconfiguredSupplier } from "../types/margin-rules.types";
import type { SupplierTarget } from "./supplier-dialog";

/** Suppliers with active products and no margin: those products have no margin until the supplier is configured. */
export default function UnconfiguredTab({
  unconfigured,
  canManage,
  onConfigure,
}: {
  unconfigured: UnconfiguredSupplier[];
  canManage: boolean;
  onConfigure: (target: SupplierTarget) => void;
}) {
  if (unconfigured.length === 0) {
    return (
      <StatePanel icon={CircleCheck} title="Todos los proveedores con productos activos tienen margen">
        Ningún producto activo se queda sin margen por falta de su proveedor.
      </StatePanel>
    );
  }
  const sorted = [...unconfigured].sort((a, b) => b.active_products - a.active_products);
  const total = unconfigured.reduce((sum, item) => sum + item.active_products, 0);

  return (
    <div className="space-y-3">
      <p className="max-w-prose text-[13px] text-text-secondary">
        {formatCount(total)} productos activos de {formatCount(unconfigured.length)} proveedores no tienen margen de proveedor. Con las
        reglas activas quedan sin margen, aunque una excepción los cumpla: primero se configura el proveedor.
      </p>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <caption className="sr-only">Proveedores sin margen configurado</caption>
          <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2">Proveedor</th>
              <th scope="col" className="px-3 py-2 text-right">Productos activos</th>
              {canManage && (
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sorted.map((item) => {
              const code = item.supplier_code;
              const name = supplierLabel(code, item.supplier_name);
              return (
                <tr key={code ?? "sin-proveedor"}>
                  <td className="max-w-72 px-3 py-2">
                    <span className="block truncate font-medium" title={name}>{name}</span>
                    <span className="block text-xs text-text-secondary">
                      {code ? <span className="font-mono">Código {code}</span> : "Productos sin proveedor comercial en el maestro"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatCount(item.active_products)}</td>
                  {canManage && (
                    <td className="whitespace-nowrap px-2 py-1.5 text-right">
                      {code && (
                        <Button variant="outline" size="sm" onClick={() => onConfigure({ supplier_code: code, supplier_name: item.supplier_name })} className="max-md:h-11">
                          <Settings2 aria-hidden="true" /> Configurar
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
