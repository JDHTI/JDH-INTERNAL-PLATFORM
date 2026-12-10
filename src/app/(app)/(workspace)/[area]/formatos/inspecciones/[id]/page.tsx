import { requireModule } from "@/features/areas/server/area-access";
import InspectionDetail from "@/features/sig-formats/components/inspection-detail";
import { SIG_FORMATS_SEGMENT } from "@/shared/config/areas.config";

export default async function InspeccionPage({
  params,
  searchParams,
}: {
  params: Promise<{ area: string; id: string }>;
  searchParams: Promise<{ registrada?: string }>;
}) {
  const [{ area, id }, { registrada }] = await Promise.all([params, searchParams]);
  await requireModule(area, SIG_FORMATS_SEGMENT);

  return <InspectionDetail area={area} id={id} justRegistered={registrada === "1"} />;
}
