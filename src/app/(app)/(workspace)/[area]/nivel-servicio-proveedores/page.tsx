import { requireModule } from "@/features/areas/server/area-access";
import SupplierLevelScreen from "@/features/supplier-service-level/components/supplier-level-screen";
import PageHeader from "@/shared/components/page-header";

export default async function NivelServicioProveedoresPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "nivel-servicio-proveedores");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nivel de servicio de proveedores"
        description="Si los proveedores entregaron las órdenes de compra cumplidas a tiempo y completas, línea por línea, y por qué no."
      />
      <SupplierLevelScreen view="lines" />
    </div>
  );
}
