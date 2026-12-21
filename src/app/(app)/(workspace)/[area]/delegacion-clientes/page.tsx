import { requireModule } from "@/features/areas/server/area-access";
import DelegationsScreen from "@/features/customer-delegations/components/delegations-screen";
import PageHeader from "@/shared/components/page-header";
import { CUSTOMER_DELEGATIONS_SEGMENT } from "@/shared/config/areas.config";

export default async function DelegacionClientesPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, CUSTOMER_DELEGATIONS_SEGMENT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delegación de clientes"
        description="Supernumerarios, reemplazos y asesoras del call center: qué clientes de otros vendedores ve cada persona en el cotizador y en actualización de listas, y hasta cuándo."
      />
      <DelegationsScreen />
    </div>
  );
}
