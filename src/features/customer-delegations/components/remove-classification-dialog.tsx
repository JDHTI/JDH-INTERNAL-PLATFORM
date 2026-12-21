"use client";

import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/api-client";

import { useRemoveClassification } from "../hooks/use-customer-delegations";
import { formatCount } from "../lib/format";
import type { ClassifiedUser } from "../types/customer-delegations.types";
import ConfirmEndDialog from "./confirm-end-dialog";

/** Closes the person's classification, which ends every seller assignment they have in force. */
export default function RemoveClassificationDialog({ person, onClose }: { person: ClassifiedUser | null; onClose: () => void }) {
  const remove = useRemoveClassification();
  const [error, setError] = useState<string | null>(null);
  const name = person ? person.user.name || person.user.email : "";
  const sellers = person?.active_sellers.length ?? 0;

  const close = () => {
    setError(null);
    onClose();
  };

  return (
    <ConfirmEndDialog
      open={person !== null}
      onOpenChange={(open) => !open && close()}
      title={`¿Quitar la clasificación de ${name}?`}
      confirmLabel="Quitar clasificación"
      isPending={remove.isPending}
      error={error}
      onConfirm={() =>
        person &&
        remove.mutate(person.user.id, {
          onSuccess: () => {
            toast.success(`Se quitó la clasificación de ${name}.`);
            close();
          },
          onError: (failure) => setError(errorMessage(failure)),
        })
      }
    >
      {person?.classification.access_level === "all"
        ? `Desde ahora deja de ver todos los clientes en el cotizador`
        : "Desde ahora deja de ver los clientes de otros vendedores"}
      {sellers > 0 ? ` y terminan sus ${sellers === 1 ? "asignación vigente" : `${formatCount(sellers)} asignaciones vigentes`}` : ""}. Lo
      que tenía en curso para esos clientes pasa a sus titulares y le queda en solo lectura. Lo que espera validación sigue su
      curso en BI.
    </ConfirmEndDialog>
  );
}
