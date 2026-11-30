import { requireModule } from "@/features/areas/server/area-access";
import TrainingScreen from "@/features/training/components/training-screen";
import PageHeader from "@/shared/components/page-header";
import { TRAINING_ADMIN_SEGMENT } from "@/shared/config/areas.config";

export default async function GestionFormacionPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, TRAINING_ADMIN_SEGMENT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión de formación"
        description="Las rutas de formación de todas las áreas en un solo lugar: armarlas, asignarlas a personas y seguir quién las completó."
      />
      <TrainingScreen scope={{ kind: "global", area }} />
    </div>
  );
}
