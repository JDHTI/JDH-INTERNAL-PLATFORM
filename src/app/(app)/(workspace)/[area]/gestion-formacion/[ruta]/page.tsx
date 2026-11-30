import { notFound } from "next/navigation";

import { requireModule } from "@/features/areas/server/area-access";
import RouteEditor from "@/features/training/components/route-editor";
import { isRouteId } from "@/features/training/lib/scope";
import { TRAINING_ADMIN_SEGMENT } from "@/shared/config/areas.config";

export default async function GestionFormacionRutaPage({ params }: { params: Promise<{ area: string; ruta: string }> }) {
  const { area, ruta } = await params;
  await requireModule(area, TRAINING_ADMIN_SEGMENT);
  if (!isRouteId(ruta)) notFound();

  return <RouteEditor scope={{ kind: "global", area }} routeId={ruta} />;
}
