import { requireModule } from "@/features/areas/server/area-access";
import Summary360View from "@/features/summary-360/components/summary-360-view";

export default async function Resumen360Page({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, "resumen-360");

  // The header lives in the view: its title names the C.O. chosen.
  return <Summary360View />;
}
