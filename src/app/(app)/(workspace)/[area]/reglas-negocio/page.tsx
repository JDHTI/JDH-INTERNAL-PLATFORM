import { Suspense } from "react";

import { requireModule } from "@/features/areas/server/area-access";
import BusinessRulesView from "@/features/business-rules/components/business-rules-view";
import PageHeader from "@/shared/components/page-header";
import { BUSINESS_RULES_SEGMENT } from "@/shared/config/areas.config";

/** BI's business rules, read only, from the API's rule documents (API #197). */
export default async function ReglasNegocioPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, BUSINESS_RULES_SEGMENT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reglas de negocio"
        description="Cómo calcula la plataforma costos, márgenes, apoyos y pedidos: qué hace cada regla, dónde aplica, su fórmula y sus excepciones."
      />
      {/* The document and the rule come from the address (?doc=…#…), read on the client. */}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las reglas de negocio" />}>
        <BusinessRulesView />
      </Suspense>
    </div>
  );
}
