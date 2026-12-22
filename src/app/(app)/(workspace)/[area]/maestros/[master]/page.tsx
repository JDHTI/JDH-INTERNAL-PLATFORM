import { notFound } from "next/navigation";

import { areaPermissions, requireGeneralMaster, requireModule } from "@/features/areas/server/area-access";
import CommercialMasterTable from "@/features/commercial-masters/components/commercial-master-table";
import PriceChangesView from "@/features/commercial-masters/components/price-changes-view";
import PriceIncreaseAnalysisView from "@/features/commercial-masters/components/price-increase-analysis-view";
import PriceIncreasesView from "@/features/commercial-masters/components/price-increases-view";
import SiesaLoadsView from "@/features/commercial-masters/components/siesa-loads-view";
import { MASTERS_SEGMENT, findCommercialMaster } from "@/features/commercial-masters/config/masters.config";
import { canOpenProductsView, productsView, productsViews } from "@/features/commercial-masters/config/products-views";
import PageHeader from "@/shared/components/page-header";

export default async function MaestroPage({
  params,
  searchParams,
}: {
  params: Promise<{ area: string; master: string }>;
  searchParams: Promise<{ vista?: string }>;
}) {
  const { area, master: key } = await params;
  const master = findCommercialMaster(key);
  if (!master) notFound();
  await requireModule(area, MASTERS_SEGMENT);
  // Each area lists the general masters chosen for it in Módulos por área.
  await requireGeneralMaster(area, master.key);

  if (master.key === "productos") {
    // The master gives the catalog; the price changes, the increase history, its analysis and
    // its loads each ask for their own permission (API #165). Comercial gets the price changes
    // and never the views with costs (2026-12-15). Without an answer from the API only the
    // catalog shows; the API refuses the rest anyway.
    const permissions = (await areaPermissions(area)) ?? new Set<string>();
    const asked = productsView((await searchParams).vista);
    const view = canOpenProductsView(asked, permissions) ? asked : "maestro";
    const views = productsViews(`/${area}/${MASTERS_SEGMENT}/${master.key}`, master.description, permissions);
    return (
      <div className="space-y-6">
        {views.length > 1 ? (
          <PageHeader views={views} current={view} viewsLabel="Vistas de productos" />
        ) : (
          <PageHeader title={master.name} description={master.description} />
        )}
        {view === "cambios" ? (
          <PriceChangesView />
        ) : view === "alzas" ? (
          <PriceIncreasesView />
        ) : view === "analisis" ? (
          <PriceIncreaseAnalysisView />
        ) : view === "lotes" ? (
          <SiesaLoadsView />
        ) : (
          <CommercialMasterTable
            key={master.key}
            masterKey={master.key}
            refreshHref={permissions.has("actualizacion-maestros") ? `/${area}/actualizacion-maestros` : undefined}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={master.name} description={master.description} />
      {/* Keyed so paging and search start over when the dropdown changes master. */}
      <CommercialMasterTable key={master.key} masterKey={master.key} />
    </div>
  );
}
