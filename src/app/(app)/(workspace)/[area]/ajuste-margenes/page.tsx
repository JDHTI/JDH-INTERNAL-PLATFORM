import { requireModule } from "@/features/areas/server/area-access";
import MarginRulesScreen from "@/features/margin-rules/components/margin-rules-screen";
import PageHeader from "@/shared/components/page-header";
import { MARGIN_RULES_SEGMENT } from "@/shared/config/areas.config";

export default async function AjusteMargenesPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  await requireModule(area, MARGIN_RULES_SEGMENT);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajuste de márgenes"
        description="El margen óptimo de cada producto sale del margen de su proveedor por canal, corregido por excepciones por referencia, grupo, subcategoría o categoría."
      />
      <MarginRulesScreen />
    </div>
  );
}
