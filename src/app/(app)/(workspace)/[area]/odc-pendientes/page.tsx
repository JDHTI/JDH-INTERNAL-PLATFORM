import { requireModule } from "@/features/areas/server/area-access";
import PendingOrdersView from "@/features/purchases/components/pending-orders-view";
import PageHeader from "@/shared/components/page-header";

export default async function OdcPendientesPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "odc-pendientes");

  return (
    <div className="space-y-6">
      <PageHeader
        title="ODC pendientes"
        description="Lo que falta por llegar de las órdenes de compra abiertas, por antigüedad y por proveedor, con el lead time pactado y el real."
      />
      <PendingOrdersView />
    </div>
  );
}
