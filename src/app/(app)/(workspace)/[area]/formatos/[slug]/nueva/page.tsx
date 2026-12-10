import { requireModule } from "@/features/areas/server/area-access";
import InspectionForm from "@/features/sig-formats/components/inspection-form";
import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";

export default async function NuevaInspeccionPage({ params }: { params: Promise<{ area: string; slug: string }> }) {
  const { area, slug } = await params;
  await requireModule(area, SIG_FORMATS_SEGMENT);

  return <InspectionForm area={area} slug={slug} />;
}
