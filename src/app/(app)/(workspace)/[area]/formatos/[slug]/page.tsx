import { requireModule } from "@/features/areas/server/area-access";
import FormatScreen from "@/features/sig-formats/components/format-screen";
import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";

export default async function FormatoPage({ params }: { params: Promise<{ area: string; slug: string }> }) {
  const { area, slug } = await params;
  await requireModule(area, SIG_FORMATS_SEGMENT);

  return <FormatScreen area={area} slug={slug} />;
}
