import { notFound } from "next/navigation";

import { requireModule } from "@/features/areas/server/area-access";
import RouteEditor from "@/features/training/components/route-editor";
import { isRouteId } from "@/features/training/lib/scope";
import { TRAINING_SEGMENT } from "@/shared/config/areas.config";

export default async function RutaFormacionPage({ params }: { params: Promise<{ area: string; ruta: string }> }) {
  const { area, ruta } = await params;
  await requireModule(area, TRAINING_SEGMENT);
  if (!isRouteId(ruta)) notFound();

  return <RouteEditor scope={{ kind: "area", area }} routeId={ruta} />;
}
