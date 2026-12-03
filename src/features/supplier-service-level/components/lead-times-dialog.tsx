"use client";

import { useId, useRef, useState } from "react";
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import { Button } from "@/shared/components/ui/button";
import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { Dialog, DialogError } from "@/shared/components/ui/dialog";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Input } from "@/shared/components/ui/input";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";

import { useDeleteLeadTime, useLeadTimes, useSaveLeadTime, useUploadLeadTimes } from "../hooks/use-supplier-service-level";
import { formatWhen } from "../lib/format";
import type { DeliveryType, LeadTime, LeadTimeUpload } from "../types/supplier-service-level.types";

const PAGE_SIZE = 50;
const count = new Intl.NumberFormat("es-CO");
const TYPES: DeliveryType[] = ["DIRECTA", "INDIRECTA", "TRASLADO"];
const TYPE_OPTIONS = TYPES.map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() }));

/** Whole days from 0 to 365, or empty; undefined when it is not one. */
function parseDays(text: string): number | null | undefined {
  const value = text.trim();
  if (value === "") return null;
  if (!/^\d+$/.test(value)) return undefined;
  const days = Number(value);
  return days <= 365 ? days : undefined;
}

/**
 * The supplier delivery times by C.O. and NIT, which set each line's
 * deadline. Edited one by one or loaded from the area's «Tiempos de entrega
 * Proveedor» workbook; a change makes the lines read again.
 */
export default function LeadTimesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} wide title="Tiempos de entrega de proveedores" description="Los días de entrega de cada proveedor en cada C.O. fijan la fecha límite de sus líneas.">
      {open && <LeadTimes />}
    </Dialog>
  );
}

function LeadTimes() {
  const [co, setCo] = useState("");
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<LeadTime | null>(null);
  const q = useDebouncedValue(text.trim());
  const coQuery = useDebouncedValue(co.trim());
  const query = useLeadTimes({ co: coQuery, q, page, size: PAGE_SIZE }, true);
  const remove = useDeleteLeadTime();
  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <UploadBox />
      <NewLeadTime />

      <div className="grid gap-2 sm:grid-cols-[8rem_1fr]">
        <Input
          value={co}
          onChange={(event) => {
            setCo(event.target.value);
            setPage(1);
          }}
          placeholder="C.O.: 001"
          aria-label="Filtrar por C.O."
        />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
          <Input
            type="search"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPage(1);
            }}
            placeholder="NIT o nombre del proveedor"
            aria-label="Buscar por NIT o nombre del proveedor"
            className="pl-9"
          />
        </div>
      </div>

      {query.isPending ? (
        <div className="h-48 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando los tiempos de entrega" />
      ) : query.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(query.error)}
        </p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-text-secondary">{q || coQuery ? "Ningún tiempo de entrega coincide." : "Aún no hay tiempos de entrega: carga el libro del área."}</p>
      ) : (
        <div className="space-y-2">
          <div className="max-h-[45vh] overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Tiempos de entrega por C.O. y proveedor</caption>
              <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-2">C.O.</th>
                  <th scope="col" className="px-3 py-2">Proveedor</th>
                  <th scope="col" className="px-3 py-2 text-right">Días</th>
                  <th scope="col" className="px-3 py-2">Tipo</th>
                  <th scope="col" className="px-3 py-2">Actualizado</th>
                  <th scope="col" className="w-20 px-3 py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const key = `${row.co}|${row.nit}`;
                  return editing === key ? (
                    <EditRow key={key} row={row} onDone={() => setEditing(null)} />
                  ) : (
                    <tr key={key}>
                      <td className="px-3 py-1.5 tabular-nums">{row.co}</td>
                      <td className="px-3 py-1.5">
                        <span className="block">{row.supplier_name ?? "Sin nombre"}</span>
                        <span className="block text-xs tabular-nums text-text-secondary">NIT {row.nit}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{row.days ?? "—"}</td>
                      <td className="px-3 py-1.5">{row.delivery_type ?? "—"}</td>
                      <td className="px-3 py-1.5 text-xs text-text-secondary">
                        {row.updated_at ? formatWhen(row.updated_at) : "—"}
                        {row.updated_by && <span className="block">{row.updated_by}</span>}
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="flex">
                          <Button variant="ghost" size="icon-sm" onClick={() => setEditing(key)} aria-label={`Editar el tiempo de ${row.supplier_name ?? row.nit} en ${row.co}`}>
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => setRemoving(row)} aria-label={`Quitar el tiempo de ${row.supplier_name ?? row.nit} en ${row.co}`}>
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {query.data && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">{count.format(query.data.total)} tiempos de entrega</span>
              <Pager page={query.data.page} size={query.data.size} total={query.data.total} count={rows.length} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      <ConfirmDeleteDialog
        open={removing !== null}
        onOpenChange={(next) => {
          if (!next) {
            setRemoving(null);
            remove.reset();
          }
        }}
        title="Quitar el tiempo de entrega"
        confirmLabel="Quitar"
        isPending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
        onConfirm={() => removing && remove.mutate({ co: removing.co, nit: removing.nit }, { onSuccess: () => setRemoving(null) })}
      >
        {removing && (
          <>
            {removing.supplier_name ?? `NIT ${removing.nit}`} queda sin tiempo de entrega en el C.O. {removing.co}: sus líneas pasan a «Sin tiempo».
          </>
        )}
      </ConfirmDeleteDialog>
    </div>
  );
}

function UploadBox() {
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceId = useId();
  const [replace, setReplace] = useState(false);
  const [result, setResult] = useState<LeadTimeUpload | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const upload = useUploadLeadTimes();

  const choose = (file: File | undefined) => {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      setLocalError(`El archivo debe ser .xlsx. Elegiste «${file.name}».`);
      return;
    }
    setLocalError(null);
    setFileName(file.name);
    setResult(null);
    upload.mutate(
      { file, replace },
      {
        onSuccess: (done) => {
          setResult(done);
          toast.success(`Tiempos de entrega cargados: ${count.format(done.saved)}.`);
        },
      }
    );
  };

  return (
    <section aria-label="Cargar el libro de tiempos de entrega" className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="sr-only"
          tabIndex={-1}
          aria-label="Libro de tiempos de entrega"
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
          <Upload aria-hidden="true" /> {upload.isPending ? "Cargando…" : "Cargar libro .xlsx"}
        </Button>
        <label htmlFor={replaceId} className="flex items-center gap-2 text-sm">
          <input id={replaceId} type="checkbox" checked={replace} onChange={(event) => setReplace(event.target.checked)} className="size-4 accent-[var(--primary)]" />
          Reemplazar todo: quita los que el libro no trae
        </label>
        {fileName && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-text-secondary">
            <FileSpreadsheet className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{fileName}</span>
          </span>
        )}
      </div>
      <p className="text-xs text-text-secondary">El libro «Tiempos de entrega Proveedor» con las columnas C.O., Proveedor, NIT, Tiempo entrega (días) y Tipo entrega.</p>
      <DialogError message={localError ?? (upload.isError ? errorMessage(upload.error) : null)} />
      {result && (
        <div className="space-y-1 text-sm" aria-live="polite">
          <p>
            {count.format(result.saved)} guardados{result.replaced && ", reemplazando la tabla"}
            {result.problems.length > 0 && <> · {count.format(result.problems.length)} filas sin tomar</>}
          </p>
          {result.problems.length > 0 && (
            <ul className="max-h-32 list-inside list-disc overflow-auto text-xs text-text-secondary">
              {result.problems.map((problem, index) => (
                <li key={index}>{problem}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function NewLeadTime() {
  const [co, setCo] = useState("");
  const [nit, setNit] = useState("");
  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [type, setType] = useState("");
  const save = useSaveLeadTime();
  const parsed = parseDays(days);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (parsed === undefined) return;
    save.mutate(
      { co: co.trim(), nit: nit.trim(), supplier_name: name.trim() || null, days: parsed, delivery_type: (type || null) as DeliveryType | null },
      {
        onSuccess: () => {
          toast.success("Tiempo de entrega guardado.");
          setCo("");
          setNit("");
          setName("");
          setDays("");
          setType("");
        },
      }
    );
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[6rem_9rem_1fr_6rem_9rem_auto]">
        <Input value={co} onChange={(event) => setCo(event.target.value)} placeholder="C.O." aria-label="C.O." maxLength={20} />
        <Input value={nit} onChange={(event) => setNit(event.target.value)} placeholder="NIT" aria-label="NIT del proveedor" maxLength={20} />
        <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Proveedor (opcional)" aria-label="Nombre del proveedor" maxLength={200} />
        <Input
          value={days}
          onChange={(event) => setDays(event.target.value)}
          placeholder="Días"
          aria-label="Días de entrega"
          inputMode="numeric"
          aria-invalid={parsed === undefined || undefined}
        />
        <Dropdown options={TYPE_OPTIONS} value={type} onValueChange={setType} placeholder="Tipo" aria-label="Tipo de entrega" clearable clearLabel="Quitar el tipo" />
        <Button type="submit" disabled={!co.trim() || !nit.trim() || parsed === undefined || save.isPending}>
          <Plus aria-hidden="true" /> Agregar
        </Button>
      </div>
      {parsed === undefined && <p className="text-[13px] text-danger">Los días van de 0 a 365, sin decimales.</p>}
      <DialogError message={save.isError ? errorMessage(save.error) : null} />
    </form>
  );
}

function EditRow({ row, onDone }: { row: LeadTime; onDone: () => void }) {
  const [days, setDays] = useState(row.days === null ? "" : String(row.days));
  const [type, setType] = useState(row.delivery_type ?? "");
  const save = useSaveLeadTime();
  const parsed = parseDays(days);
  return (
    <tr className="bg-canvas-subtle">
      <td className="px-3 py-1.5 tabular-nums">{row.co}</td>
      <td className="px-3 py-1.5">
        <span className="block">{row.supplier_name ?? "Sin nombre"}</span>
        <span className="block text-xs tabular-nums text-text-secondary">NIT {row.nit}</span>
      </td>
      <td className="px-3 py-1.5">
        <Input value={days} onChange={(event) => setDays(event.target.value)} aria-label="Días de entrega" inputMode="numeric" className="w-20 text-right" aria-invalid={parsed === undefined || undefined} autoFocus />
      </td>
      <td className="px-3 py-1.5">
        <Dropdown options={TYPE_OPTIONS} value={type} onValueChange={setType} placeholder="Tipo" aria-label="Tipo de entrega" clearable clearLabel="Quitar el tipo" size="sm" />
      </td>
      <td colSpan={2} className="px-3 py-1.5">
        <div className="flex gap-1">
          <Button
            size="sm"
            disabled={parsed === undefined || save.isPending}
            onClick={() =>
              parsed !== undefined &&
              save.mutate(
                { co: row.co, nit: row.nit, supplier_name: row.supplier_name, days: parsed, delivery_type: (type || null) as DeliveryType | null },
                { onSuccess: onDone }
              )
            }
          >
            {save.isPending ? "Guardando…" : "Guardar"}
          </Button>
          <Button size="sm" variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        </div>
        {save.isError && (
          <p role="alert" className="mt-1 text-xs text-danger">
            {errorMessage(save.error)}
          </p>
        )}
      </td>
    </tr>
  );
}
