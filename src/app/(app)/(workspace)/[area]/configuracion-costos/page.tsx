import { requireModule } from "@/features/areas/server/area-access";
import CostsScreen from "@/features/costs/components/costs-screen";
import PageHeader from "@/shared/components/page-header";

export default async function ConfiguracionCostosPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "configuracion-costos");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajuste de criterios"
        description="Las reglas con las que trabaja Costos, como el umbral desde el que una entrada es novedad, y quién las cambió."
      />
      <CostsScreen view={{ kind: "criteria" }} />
    </div>
  );
}
