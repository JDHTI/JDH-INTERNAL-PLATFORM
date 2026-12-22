import { requireModule } from "@/features/areas/server/area-access";
import TrackingScreen from "@/features/sales-tracking/components/tracking-screen";
import PageHeader from "@/shared/components/page-header";
import { SALES_TRACKING_SEGMENT } from "@/shared/config/areas.config";

export default async function SeguimientoVentasPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, SALES_TRACKING_SEGMENT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Seguimiento de ventas"
        description="La venta del mes contra su presupuesto, y su detalle por cliente, vendedor, proveedor o producto, en los niveles que elijas."
      />
      <TrackingScreen />
    </div>
  );
}
