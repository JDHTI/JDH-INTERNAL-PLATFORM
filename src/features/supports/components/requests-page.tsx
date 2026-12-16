"use client";

import { useState } from "react";

import { HandCoins } from "lucide-react";

import PageHeader from "@/shared/components/page-header";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";

import { useSupportPermissions } from "../hooks/use-supports";

import InternalRequestsBrowser, { type RequestScope } from "./internal-requests-browser";
import MarginRequestDialog from "./margin-request-dialog";

/**
 * The internal supports asked from the quoter or from here: pending ones and the history,
 * nothing else. BI reviews them all; a coordinator or director of the commercial master, the
 * ones assigned to them; whoever quotes, their own. The older JDH requests no longer show
 * here (2026-12-16). The API decides who sees what.
 */
export default function RequestsPage() {
  const permissions = useSupportPermissions();
  const data = permissions.data;
  const review = data?.can_review_internal === true;
  const requester = data?.can_request_internal === true;
  // BI's view already holds the assigned ones; this is for the coordinators and directors.
  const assignedReviewer = data?.can_review_assigned === true && !review;
  const allowed = review || requester || assignedReviewer;
  // Whoever quotes asks (BI, who approves, does not): by customer and reference, with no quotation.
  const canAskMargin = requester && !review;
  const [asking, setAsking] = useState(false);
  // Who decides and also asks keeps both lists, one at a time.
  const [own, setOwn] = useState(false);
  const scope: RequestScope = review ? "review" : assignedReviewer && !(requester && own) ? "assigned" : "own";

  if (permissions.isPending) {
    return <div className="h-8 w-64 animate-pulse rounded-md bg-canvas-subtle" aria-busy="true" aria-label="Validando permisos" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Excepciones de margen"
        description={
          review
            ? "Revisa los apoyos que piden desde las cotizaciones, decide y consulta su historial."
            : assignedReviewer
              ? "Decide las solicitudes que te asignaron y consulta su historial."
              : "Consulta el estado y las decisiones de los apoyos que pediste."
        }
        aside={
          canAskMargin ? (
            <Button onClick={() => setAsking(true)} className="max-sm:h-11">
              <HandCoins aria-hidden="true" /> Pedir margen autorizado
            </Button>
          ) : undefined
        }
      />
      <MarginRequestDialog open={asking} onClose={() => setAsking(false)} />
      {assignedReviewer && requester && (
        <div role="group" aria-label="Qué solicitudes" className="flex flex-wrap gap-2">
          <ToggleChip active={!own} onClick={() => setOwn(false)}>
            Asignadas a mí
          </ToggleChip>
          <ToggleChip active={own} onClick={() => setOwn(true)}>
            Mis solicitudes
          </ToggleChip>
        </div>
      )}
      {allowed ? (
        <InternalRequestsBrowser key={scope} scope={scope} />
      ) : (
        <StatePanel icon={HandCoins} title="Sin acceso a las solicitudes">
          Tu rol no pide ni revisa apoyos internos. Si los necesitas, pídele el permiso al administrador del área.
        </StatePanel>
      )}
    </div>
  );
}
