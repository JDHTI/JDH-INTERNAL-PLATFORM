import { requireModule } from "@/features/areas/server/area-access";
import AllInspections from "@/features/sig-formats/components/all-inspections";
import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";

export default async function InspeccionesPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, SIG_FORMATS_SEGMENT);

  return <AllInspections area={area} />;
}
