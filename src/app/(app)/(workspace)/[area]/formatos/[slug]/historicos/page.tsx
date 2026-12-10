import { requireModule } from "@/features/areas/server/area-access";
import ImportsScreen from "@/features/sig-formats/components/imports-screen";
import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";

export default async function HistoricosPage({ params }: { params: Promise<{ area: string; slug: string }> }) {
  const { area, slug } = await params;
  await requireModule(area, SIG_FORMATS_SEGMENT);

  return <ImportsScreen area={area} slug={slug} />;
}
