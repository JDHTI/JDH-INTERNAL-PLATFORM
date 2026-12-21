"use client";

import { useState } from "react";
import { CloudOff, Lock, RefreshCw } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { errorMessage } from "@/shared/lib/api-client";

import { useDelegationPermissions } from "../hooks/use-customer-delegations";
import ClassificationsTab from "./classifications-tab";
import PeopleTab from "./people-tab";

type Tab = "personas" | "clasificaciones";

const PANEL_ID = "customer-delegations-panel";

/**
 * «Delegación de clientes»: who covers which salespeople, and the classifications that say how
 * much each person sees. The route already checked the module key; what the person may change
 * comes from GET /customer-delegations/permissions (`can_manage`), never from the area.
 */
export default function DelegationsScreen() {
  const permissions = useDelegationPermissions();
  const [tab, setTab] = useState<Tab>("personas");

  if (permissions.isPending) {
    return <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando la delegación de clientes" />;
  }
  if (permissions.isError) {
    return (
      <StatePanel
        icon={CloudOff}
        tone="danger"
        title="No se pudieron cargar tus permisos"
        action={
          <Button variant="outline" onClick={() => void permissions.refetch()}>
            <RefreshCw aria-hidden="true" /> Reintentar
          </Button>
        }
      >
        {errorMessage(permissions.error)}
      </StatePanel>
    );
  }
  if (!permissions.data.can_read) {
    return (
      <StatePanel icon={Lock} title="No tienes acceso a la delegación de clientes">
        Tu rol en el área no incluye este módulo. Pídelo al líder de BI o de Comercial.
      </StatePanel>
    );
  }

  const canManage = permissions.data.can_manage;
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Delegación de clientes" className="flex flex-wrap border-b border-border">
        <ViewTab selected={tab === "personas"} onSelect={() => setTab("personas")} controls={PANEL_ID}>
          Personas
        </ViewTab>
        <ViewTab selected={tab === "clasificaciones"} onSelect={() => setTab("clasificaciones")} controls={PANEL_ID}>
          Clasificaciones
        </ViewTab>
      </div>
      <div id={PANEL_ID} role="tabpanel">
        {tab === "personas" ? <PeopleTab canManage={canManage} /> : <ClassificationsTab canManage={canManage} />}
      </div>
    </div>
  );
}
