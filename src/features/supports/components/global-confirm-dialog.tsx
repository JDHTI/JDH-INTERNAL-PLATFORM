"use client";

import { Alert } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";

import type { GlobalSupportItem } from "../types/support.types";

/** Creating one or several from the form, editing one, or loading a file. */
export type GlobalConfirmMode = "crear" | "editar" | "carga";

const count = (n: number, one: string, many: string) => `${n.toLocaleString("es-CO")} ${n === 1 ? one : many}`;

/**
 * Asks before a global support is written (API #226): one with no customer or no reference
 * covers every customer of its regional, channel or unit, or the supplier's whole portfolio. On
 * 2026-12-16 a support typed without its NIT priced every customer of Antioquia. The form opens
 * it before sending; the API's 409 `confirmar_apoyo_global` opens it too, as a safety net.
 */
export default function GlobalConfirmDialog({
  items,
  total,
  mode,
  pending,
  error,
  canConfirm = true,
  onConfirm,
  onCancel,
}: {
  /** null keeps it closed. */
  items: GlobalSupportItem[] | null;
  /** The bulk load's `global_rows`: the list brings the first 50 only. */
  total?: number;
  mode: GlobalConfirmMode;
  pending: boolean;
  error: string | null;
  /** False when the file cannot be loaded yet (it has errors): the list is shown, without the button. */
  canConfirm?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const shown = items ?? [];
  const n = mode === "carga" ? Math.max(total ?? 0, shown.length) : shown.length;
  const title =
    mode === "carga"
      ? `${count(n, "fila crea un apoyo global", "filas crean apoyos globales")}`
      : mode === "editar"
        ? "Con este cambio el apoyo queda global"
        : n > 1
          ? `Vas a crear ${n} apoyos globales`
          : "Vas a crear un apoyo global";
  const confirmLabel =
    mode === "carga"
      ? pending
        ? "Aplicando"
        : "Cargar confirmando apoyos globales"
      : mode === "editar"
        ? pending
          ? "Guardando"
          : "Sí, guardar el apoyo global"
        : pending
          ? "Creando"
          : n > 1
            ? "Sí, crear apoyos globales"
            : "Sí, crear apoyo global";

  return (
    <Dialog
      open={items !== null}
      onOpenChange={(open) => {
        if (!open && !pending) onCancel();
      }}
      title={title}
      description={
        mode === "carga"
          ? "Sin cliente o sin referencia, cada apoyo aplica a todos los clientes o a todos los productos que cumplan el resto de su alcance. Solo cuentan las filas que crean apoyos: las que actualizan uno guardado no piden confirmación."
          : "Sin cliente o sin referencia, el apoyo aplica a todos los clientes o a todos los productos que cumplan el resto de su alcance. Confírmalo solo si es lo que quieres."
      }
      wide={mode === "carga" || n > 1}
    >
      <div className="space-y-4">
        {mode === "carga" || n > 1 ? (
          <ItemsTable items={shown} byRow={mode === "carga"} />
        ) : (
          shown[0] && <SingleItem item={shown[0]} />
        )}
        {mode === "carga" && n > shown.length && (
          <p className="text-[13px] text-text-secondary">
            Se muestran las primeras {shown.length} de {n.toLocaleString("es-CO")} filas.
          </p>
        )}
        {!canConfirm && (
          <p role="status" className="rounded-md bg-canvas-subtle px-3 py-2 text-sm">
            El archivo todavía no se puede cargar: corrige los errores de la simulación y vuelve a simular.
          </p>
        )}
        <DialogError message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={pending}>
            Cancelar
          </Button>
          {canConfirm && (
            <Button onClick={onConfirm} disabled={pending}>
              {confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </div>
    </Dialog>
  );
}

function SingleItem({ item }: { item: GlobalSupportItem }) {
  return (
    <div className="space-y-3">
      {item.warning && <Alert severity="warning">{item.warning}.</Alert>}
      <dl className="grid gap-2 text-sm sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center">
        <dt className="text-text-secondary">A quién aplica</dt>
        <dd className="min-w-0">
          <Badge tone={isCustomer(item) ? "neutral" : "warning"} title={item.customer_scope_label}>
            <span className="min-w-0 truncate">{item.customer_scope_label}</span>
          </Badge>
        </dd>
        <dt className="text-text-secondary">A qué aplica</dt>
        <dd className="min-w-0">
          <Badge tone={item.product_scope === "portafolio" ? "warning" : "neutral"} title={item.product_scope_label}>
            <span className="min-w-0 truncate">{item.product_scope_label}</span>
          </Badge>
        </dd>
      </dl>
    </div>
  );
}

/** A support that names its customer: a branch, a NIT or a business group. */
const isCustomer = (item: GlobalSupportItem) => ["sucursal", "cliente", "grupo"].includes(item.customer_scope);

function ItemsTable({ items, byRow }: { items: GlobalSupportItem[]; byRow: boolean }) {
  return (
    <div className="max-h-80 overflow-auto rounded-lg border border-border">
      <table className="w-full min-w-[560px] text-left text-sm">
        <caption className="sr-only">Apoyos globales por confirmar</caption>
        <thead className="sticky top-0 bg-canvas-subtle text-xs font-semibold text-text-secondary">
          <tr>
            <th scope="col" className="w-16 px-3 py-2 text-right">{byRow ? "Fila" : "Apoyo"}</th>
            <th scope="col" className="px-3 py-2">A quién</th>
            <th scope="col" className="px-3 py-2">A qué</th>
            <th scope="col" className="px-3 py-2">Aviso</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.position} className="align-top">
              <td className="px-3 py-2 text-right tabular-nums">{item.position}</td>
              <td className="px-3 py-2">{item.customer_scope_label}</td>
              <td className="px-3 py-2">{item.product_scope_label}</td>
              <td className="px-3 py-2 text-text-secondary">{item.warning ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
