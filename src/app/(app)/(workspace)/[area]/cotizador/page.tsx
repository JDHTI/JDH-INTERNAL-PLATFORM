import QuotationsBrowser from "@/features/quotations/components/quotations-browser";
import QuotationsGate, { QuotationRulesLink } from "@/features/quotations/components/quotations-gate";
import PageHeader from "@/shared/components/page-header";
import { requireModule } from "@/features/areas/server/area-access";

const SEGMENT = "cotizador";

export default async function CotizadorPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, SEGMENT);
  const basePath = `/${area}/${SEGMENT}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cotizador"
        description="Cotizaciones para clientes: el precio de cada referencia contra el costo de hoy, el margen objetivo y los apoyos vigentes. Si un precio necesita un margen menor, se pide un margen autorizado."
        aside={<QuotationRulesLink basePath={basePath} />}
      />
      <QuotationsGate basePath={basePath}>
        <QuotationsBrowser basePath={basePath} />
      </QuotationsGate>
    </div>
  );
}
