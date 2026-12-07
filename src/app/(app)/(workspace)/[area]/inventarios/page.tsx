import { requireModule } from "@/features/areas/server/area-access";
import InventoryView from "@/features/inventory/components/inventory-view";
import PageHeader from "@/shared/components/page-header";

export default async function InventariosPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "inventarios");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventarios"
        description="El inventario de hoy de cada C.O. contra la venta a costo de una ventana de días: días de inventario, agotadas con venta, sobreinventario y referencias sin venta."
      />
      <InventoryView />
    </div>
  );
}
