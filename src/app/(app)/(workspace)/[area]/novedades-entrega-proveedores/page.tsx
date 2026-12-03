import { requireModule } from "@/features/areas/server/area-access";
import SupplierLevelScreen from "@/features/supplier-service-level/components/supplier-level-screen";
import PageHeader from "@/shared/components/page-header";

export default async function NovedadesEntregaProveedoresPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "novedades-entrega-proveedores");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Novedades de entrega de proveedores"
        description="Las órdenes con líneas entregadas tarde, agrupadas por C.O., proveedor y orden: un motivo de incumplimiento para todas sus líneas a la vez."
      />
      <SupplierLevelScreen view="orders" />
    </div>
  );
}
