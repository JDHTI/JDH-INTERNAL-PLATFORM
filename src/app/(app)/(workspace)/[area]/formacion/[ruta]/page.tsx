import { notFound } from "next/navigation";

import { requireModule } from "@/features/areas/server/area-access";
import RouteEditor from "@/features/training/components/route-editor";
import { TRAINING_SEGMENT } from "@/shared/config/areas.config";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RutaFormacionPage({ params }: { params: Promise<{ area: string; ruta: string }> }) {
  const { area, ruta } = await params;
  await requireModule(area, TRAINING_SEGMENT);
  if (!UUID.test(ruta)) notFound();

  return <RouteEditor area={area} routeId={ruta} />;
}
