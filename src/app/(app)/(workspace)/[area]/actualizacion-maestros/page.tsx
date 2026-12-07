import { requireModule } from "@/features/areas/server/area-access";
import MastersRefreshPanel from "@/features/masters-refresh/components/masters-refresh-panel";
import PageHeader from "@/shared/components/page-header";

export default async function ActualizacionMaestrosPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "actualizacion-maestros");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Actualización de maestros"
        description="Actualiza en el DWH los maestros de clientes y productos cuando lo necesites. Corre en segundo plano y te avisa en la campana al terminar."
      />
      <MastersRefreshPanel />
    </div>
  );
}
