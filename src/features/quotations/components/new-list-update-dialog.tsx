"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ListRestart, Loader2 } from "lucide-react";

import BasePicker, { type BasePickerConfig } from "@/shared/components/pickers/base-picker";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { apiFetch, errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useCreateListUpdate } from "../hooks/use-quotations";
import { choiceFrom } from "../lib/choice-error";
import { formatCount } from "../lib/format";
import { useQuotationKind } from "../lib/kind";
import { QUOTATIONS_BASE } from "../services/quotations.service";
import type { ListKind, PriceList } from "../types/quotations.types";

const text = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * SIESA lists by code (exact, any case) or by part of the name; names repeat,
 * so the code always shows. A main list says it goes through Listas principales.
 */
const LIST_PICKER: BasePickerConfig = {
  label: "Lista de precios",
  placeholder: "Código (10U) o nombre de la lista",
  endpoint: `${QUOTATIONS_BASE}/price-lists`,
  query: { kind: "lista" },
  minChars: 1,
  emptyText: "Ninguna lista coincide. Prueba con el código exacto o con otra palabra del nombre.",
  toOption: (row) => {
    const branches = typeof row.active_branches === "number" ? row.active_branches : null;
    return {
      value: text(row.code),
      label: `${text(row.code)} · ${text(row.name) || "Sin nombre"}`,
      hint: [
        branches === null ? null : `${formatCount(branches)} ${branches === 1 ? "sucursal activa" : "sucursales activas"}`,
        row.is_active === false ? "inactiva" : null,
        row.restricted === true ? "lista principal: se actualiza en Listas principales" : null,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  },
};

/** Every customer: a list update is about the list, not a portfolio. */
function customerPicker(kind: ListKind): BasePickerConfig {
  return {
    label: "Cliente",
    placeholder: "Nombre o NIT",
    endpoint: `${QUOTATIONS_BASE}/customers`,
    query: { scope: "all", kind },
    emptyText: "Sin coincidencias. Prueba con el NIT completo.",
    toOption: (row) => ({
      value: text(row.nit),
      label: text(row.name) || text(row.nit),
      // The seller says whose customer it is: a replacement works on someone else's.
      hint:
        [`NIT ${text(row.nit)}`, text(row.channel), text(row.salesperson_name) && `Vendedor: ${text(row.salesperson_name)}`].filter(Boolean).join(" · ") +
        (row.is_active === false ? " · inactivo" : ""),
    }),
  };
}

/** The main lists, all of them: there are few, so they are chosen from a list rather than searched. */
function MainListChoice({ value, onChange }: { value: string | null; onChange: (option: AutocompleteOption) => void }) {
  const lists = useQuery({
    queryKey: ["quotations", "main-lists"],
    queryFn: () => apiFetch<{ items: PriceList[] }>(`${QUOTATIONS_BASE}/price-lists`, { query: { kind: "principal" } }),
    staleTime: 30 * 60_000,
  });
  if (lists.isPending) return <div className="h-40 animate-pulse rounded-md bg-canvas-subtle" aria-label="Cargando las listas principales" />;
  if (lists.isError) return <p role="alert" className="text-sm text-danger">{errorMessage(lists.error)}</p>;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Lista principal</legend>
      <div role="radiogroup" aria-label="Lista principal" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {lists.data.items.map((item) => {
          const checked = value === item.code;
          return (
            <button
              key={item.code}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChange({ value: item.code, label: `${item.code} · ${item.name ?? ""}` })}
              className={cn(
                "flex min-h-11 min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-left text-sm",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                checked ? "border-primary bg-primary-subtle" : "border-border-control bg-surface hover:bg-canvas-subtle"
              )}
            >
              <span className="w-10 shrink-0 font-mono font-semibold">{item.code}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{item.name ?? "Sin nombre"}</span>
                <span className="block text-xs text-text-secondary">
                  {item.active_branches ? `${formatCount(item.active_branches)} sucursales activas` : "Sin sucursales activas"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

type Mode = "lista" | "cliente";

/**
 * New list update: the list is picked by its code or its name, or through a
 * customer (the list SIESA has assigned to it). Building it reads the DWH (the
 * list, its branches and the last sales), so while it runs the dialog cannot
 * be dismissed. When the seller's branches of the customer have several lists
 * (API #169, 422 `elige_lista`), the lists are offered and the update is built
 * by the one chosen.
 */
export default function NewListUpdateDialog({
  basePath,
  open,
  onOpenChange,
}: {
  basePath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateListUpdate();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && create.isPending) return;
        onOpenChange(next);
      }}
      isForm
      title="Nueva actualización de lista"
    >
      {open && <NewListUpdateForm basePath={basePath} create={create} onCancel={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function NewListUpdateForm({
  basePath,
  create,
  onCancel,
}: {
  basePath: string;
  create: ReturnType<typeof useCreateListUpdate>;
  onCancel: () => void;
}) {
  const router = useRouter();
  const kind: ListKind = useQuotationKind() === "principal" ? "principal" : "lista";
  const [mode, setMode] = useState<Mode>("lista");
  const [choice, setChoice] = useState<AutocompleteOption | null>(null);
  const [error, setError] = useState<string | null>(null);
  // API #169: the seller's branches of that customer have several lists; one is chosen and the
  // update is built by that list.
  const [mustChoose, setMustChoose] = useState<{ lists: string[]; detail: string } | null>(null);
  const [pickedList, setPickedList] = useState("");

  const chooseCustomer = (next: AutocompleteOption | null) => {
    setChoice(next);
    setMustChoose(null);
    setPickedList("");
  };

  const chooseMode = (next: Mode) => {
    setMode(next);
    chooseCustomer(null);
    setError(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!choice) {
      setError(mode === "lista" ? "Elige la lista que vas a actualizar." : "Elige el cliente cuya lista vas a actualizar.");
      return;
    }
    if (mustChoose && !pickedList) {
      setError("Elige la lista que vas a actualizar.");
      return;
    }
    const input =
      mode === "lista" ? { price_list_id: choice.value } : mustChoose ? { price_list_id: pickedList } : { customer_nit: choice.value };
    create.mutate(input, {
      onSuccess: (quotation) => router.push(`${basePath}/${quotation.id}`),
      onError: (failure) => {
        const lists = mode === "cliente" ? choiceFrom(failure, "elige_lista") : null;
        if (lists && lists.length > 0) {
          setMustChoose({ lists, detail: errorMessage(failure) });
          setPickedList("");
          return;
        }
        setError(errorMessage(failure));
      },
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <fieldset disabled={create.isPending} className="min-w-0 space-y-4">
        <div role="group" aria-label="Cómo elegir la lista" className="flex flex-wrap items-center gap-2">
          <ToggleChip active={mode === "lista"} onClick={() => chooseMode("lista")}>
            Por lista (código o nombre)
          </ToggleChip>
          <ToggleChip active={mode === "cliente"} onClick={() => chooseMode("cliente")}>
            Por cliente
          </ToggleChip>
        </div>
        {mode === "lista" && kind === "principal" ? (
          <MainListChoice
            value={choice?.value ?? null}
            onChange={(option) => {
              setChoice(option);
              setError(null);
            }}
          />
        ) : (
          <BasePicker
            key={mode}
            config={mode === "lista" ? LIST_PICKER : customerPicker(kind)}
            selected={choice}
            onSelect={(option) => {
              chooseCustomer(option);
              setError(null);
            }}
            onClear={() => chooseCustomer(null)}
          />
        )}
        {mode === "cliente" && mustChoose && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Lista a actualizar</legend>
            <p className="text-[13px] text-warning">{mustChoose.detail}</p>
            <div role="radiogroup" aria-label="Lista a actualizar" className="flex flex-wrap gap-2">
              {mustChoose.lists.map((code) => {
                const checked = pickedList === code;
                return (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => {
                      setPickedList(code);
                      setError(null);
                    }}
                    className={cn(
                      "min-h-8 rounded-md border px-3 font-mono text-sm font-semibold max-md:min-h-11",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      checked ? "border-primary bg-primary-subtle" : "border-border-control bg-surface hover:bg-canvas-subtle"
                    )}
                  >
                    Lista {code}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        <p className="text-[13px] text-text-secondary">
          {mode === "lista"
            ? "Trae cada referencia con precio vigente en la lista. La última venta se busca entre los clientes de la lista."
            : kind === "principal"
              ? "Toma la lista que el cliente tiene asignada en SIESA, si es una lista principal. La última venta es la de ese cliente; los apoyos, los de todos los clientes de la lista."
              : "Toma la lista que el cliente tiene asignada en SIESA. La última venta es la de ese cliente; los apoyos, los de todos los clientes de la lista."}
        </p>
      </fieldset>

      <DialogError message={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={create.isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={create.isPending} className="max-md:h-11">
          {create.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ListRestart aria-hidden="true" />}
          <span aria-live="polite">{create.isPending ? "Armando la actualización…" : "Armar actualización"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
