"use client";

import { useState } from "react";

import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { errorMessage } from "@/shared/lib/api-client";

import { useRequestApprovers } from "../hooks/use-internal-requests";
import type { RequestApprover } from "../types/internal-request.types";

/** «NAME (Director)», as the tables and the detail show who decides. */
export const approverText = (approver: RequestApprover) => `${approver.name} (${approver.role})`;

/**
 * Who a new request goes to: picked by hand, else the customer's suggested director (only
 * directors decide since API #210). Required
 * in both forms; `problem` says what is missing while there is none.
 */
export function useApproverChoice(customerNit: string | null) {
  const query = useRequestApprovers(customerNit);
  const [picked, setPicked] = useState<string | null>(null);
  const code = picked ?? query.data?.suggested_code ?? "";
  const selected = query.data?.items.find((item) => item.code === code) ?? null;
  const problem = query.isPending
    ? "Cargando quién aprueba."
    : query.isError
      ? "No se pudo leer quién aprueba: reintenta."
      : !selected
        ? "Elige quién aprueba la solicitud."
        : null;
  return { query, code, setCode: setPicked, selected, problem };
}

export type ApproverChoice = ReturnType<typeof useApproverChoice>;

export function ApproverField({ id, choice, disabled }: { id: string; choice: ApproverChoice; disabled?: boolean }) {
  const { query, code, setCode, selected } = choice;
  const suggested = query.data?.suggested_code ?? null;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium">Quién aprueba</label>
      {query.isError ? (
        <Alert severity="danger">
          No se pudo leer la lista de directores: {errorMessage(query.error)}{" "}
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Reintentar</Button>
        </Alert>
      ) : (
        <Dropdown
          id={id}
          value={code}
          onValueChange={setCode}
          disabled={disabled || query.isPending}
          placeholder={query.isPending ? "Cargando…" : "Elige un director"}
          searchable
          searchPlaceholder="Buscar por nombre o equipo"
          options={(query.data?.items ?? []).map((item) => ({
            value: item.code,
            label: [item.name, item.role, item.team].filter(Boolean).join(" · "),
          }))}
          aria-describedby={`${id}-hint`}
        />
      )}
      <p id={`${id}-hint`} className="text-[13px] text-text-secondary">
        {selected?.admins_decide
          ? "La deciden los administradores, no la persona elegida."
          : selected && selected.code === suggested
            ? "Sugerido: el director a cargo del vendedor del cliente. Le llega a la campana; BI también puede decidirla."
            : "Le llega a la campana. BI también puede decidirla."}
      </p>
    </div>
  );
}
