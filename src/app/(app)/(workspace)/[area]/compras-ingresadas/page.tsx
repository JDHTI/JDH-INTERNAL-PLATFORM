import { requireModule } from "@/features/areas/server/area-access";
import ReceivedPurchasesView from "@/features/purchases/components/received-purchases-view";
import PageHeader from "@/shared/components/page-header";

export default async function ComprasIngresadasPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "compras-ingresadas");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compras ingresadas"
        description="Las entradas de almacén menos las devoluciones a proveedor, por mes, proveedor, C.O. o grupo de producto."
      />
      <ReceivedPurchasesView />
    </div>
  );
}
