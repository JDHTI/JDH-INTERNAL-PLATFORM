"use client";

import { useState } from "react";
import { Download, Pencil, Plus, Store, Upload } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { SearchInput } from "@/shared/components/ui/search-input";
import { errorMessage } from "@/shared/lib/api-client";

import { useDownloadSupplierTemplate } from "../hooks/use-margin-rules";
import { SUPPLIER_CHANNELS, actorName, fold, formatMargin, formatMoment, supplierLabel } from "../lib/format";
import type { SupplierMargin } from "../types/margin-rules.types";
import type { SupplierTarget } from "./supplier-dialog";

/** Each supplier's margin by channel, which every product of it takes. */
export default function SuppliersTab({
  suppliers,
  canManage,
  onEdit,
  onImport,
}: {
  suppliers: SupplierMargin[];
  canManage: boolean;
  onEdit: (target: SupplierTarget) => void;
  onImport: () => void;
}) {
  const [query, setQuery] = useState("");
  const template = useDownloadSupplierTemplate();
  const needle = fold(query.trim());
  const shown = needle
    ? suppliers.filter((item) => fold(`${item.supplier_code} ${item.supplier_name ?? ""}`).includes(needle))
    : suppliers;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nombre o código del proveedor"
          aria-label="Buscar proveedor"
          wrapperClassName="w-full sm:w-72"
        />
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => template.mutate()} disabled={template.isPending} className="max-md:h-11">
            <Download aria-hidden="true" /> Descargar plantilla
          </Button>
          {canManage && (
            <>
              <Button variant="outline" onClick={onImport} className="max-md:h-11">
                <Upload aria-hidden="true" /> Cargar plantilla
              </Button>
              <Button onClick={() => onEdit("new")} className="max-md:h-11">
                <Plus aria-hidden="true" /> Configurar proveedor
              </Button>
            </>
          )}
        </div>
      </div>
      {template.isError && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(template.error)}
        </p>
      )}

      {suppliers.length === 0 ? (
        <StatePanel icon={Store} title="Ningún proveedor tiene márgenes todavía">
          {canManage
            ? "Carga la hoja «Margen Proveedor» del libro Maestro Margen, o configura los proveedores uno a uno."
            : "Cuando BI cargue los márgenes por proveedor aparecerán aquí."}
        </StatePanel>
      ) : shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-text-secondary">Ningún proveedor coincide con «{query.trim()}».</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <caption className="sr-only">Margen por proveedor y canal</caption>
            <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2">Proveedor</th>
                {SUPPLIER_CHANNELS.map(({ key, label }) => (
                  <th key={key} scope="col" className="px-3 py-2 text-right">
                    {label}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2">Observación</th>
                <th scope="col" className="px-3 py-2">Actualizado</th>
                {canManage && (
                  <th scope="col" className="px-3 py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((item) => {
                const name = supplierLabel(item.supplier_code, item.supplier_name);
                return (
                  <tr key={item.supplier_code}>
                    <td className="max-w-64 px-3 py-2">
                      <span className="block truncate font-medium" title={name}>{name}</span>
                      <span className="block font-mono text-xs text-text-secondary">Código {item.supplier_code}</span>
                    </td>
                    {SUPPLIER_CHANNELS.map(({ key }) => (
                      <td key={key} className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {formatMargin(item[key])}
                      </td>
                    ))}
                    <td className="max-w-56 px-3 py-2 text-[13px]">
                      <span className="line-clamp-2" title={item.note ?? undefined}>{item.note || "—"}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px] text-text-secondary">
                      <span className="block tabular-nums">{formatMoment(item.updated_at)}</span>
                      <span className="block max-w-48 truncate">{actorName(item.updated_by)}</span>
                    </td>
                    {canManage && (
                      <td className="whitespace-nowrap px-2 py-1.5 text-right">
                        <Button variant="ghost" size="icon-sm" onClick={() => onEdit(item)} aria-label={`Editar márgenes de ${name}`} className="max-md:size-11">
                          <Pencil aria-hidden="true" />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
