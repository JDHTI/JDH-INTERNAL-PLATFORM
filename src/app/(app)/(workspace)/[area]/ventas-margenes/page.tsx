import { requireModule } from "@/features/areas/server/area-access";
import SalesView from "@/features/sales/components/sales-view";
import PageHeader from "@/shared/components/page-header";

export default async function VentasMargenesPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "ventas-margenes");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ventas y márgenes"
        description="La venta, su costo y el margen bruto antes de IVA, por día, mes o año, y por C.O., bodega, grupo de producto, canal o referencia."
      />
      <SalesView />
    </div>
  );
}
