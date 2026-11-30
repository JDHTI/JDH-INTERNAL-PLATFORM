import { requireModule } from "@/features/areas/server/area-access";
import TrainingScreen from "@/features/training/components/training-screen";
import PageHeader from "@/shared/components/page-header";
import { TRAINING_SEGMENT } from "@/shared/config/areas.config";

export default async function FormacionPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, TRAINING_SEGMENT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rutas de formación"
        description="Lo que lee cada persona nueva del área según su rol, en orden, con registro de lectura y evaluación."
      />
      <TrainingScreen scope={{ kind: "area", area }} />
    </div>
  );
}
