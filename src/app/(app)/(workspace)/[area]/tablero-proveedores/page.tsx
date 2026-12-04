import { requireModule } from "@/features/areas/server/area-access";
import SupplierLevelScreen from "@/features/supplier-service-level/components/supplier-level-screen";
import PageHeader from "@/shared/components/page-header";

export default async function TableroProveedoresPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "tablero-proveedores");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tablero de proveedores"
        description="Cantidades, órdenes, tiempo de entrega, OTIF, valor y líneas de las órdenes de compra cumplidas, por C.O., proveedor, clase ABCD y motivo."
      />
      <SupplierLevelScreen view="board" />
    </div>
  );
}
