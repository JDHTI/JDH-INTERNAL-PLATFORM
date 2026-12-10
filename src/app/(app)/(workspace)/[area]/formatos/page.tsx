import { requireModule } from "@/features/areas/server/area-access";
import FormatsIndex from "@/features/sig-formats/components/formats-index";
import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";

export default async function FormatosPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, SIG_FORMATS_SEGMENT);

  return <FormatsIndex area={area} />;
}
