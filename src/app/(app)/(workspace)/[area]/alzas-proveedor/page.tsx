import { requireModule } from "@/features/areas/server/area-access";
import CostsScreen from "@/features/costs/components/costs-screen";
import PageHeader from "@/shared/components/page-header";

/** The supplier's increase requests and, under the same key, the novelties their MAESTRA reported. */
export default async function AlzasProveedorPage({
  params,
  searchParams,
}: {
  params: Promise<{ area: string }>;
  searchParams: Promise<{ vista?: string }>;
}) {
  const { area } = await params;
  await requireModule(area, "alzas-proveedor");
  const current = (await searchParams).vista === "novedades" ? "novedades" : "solicitudes";
  const path = `/${area}/alzas-proveedor`;

  return (
    <div className="space-y-6">
      <PageHeader
        views={[
          {
            key: "solicitudes",
            label: "Alzas de proveedor",
            href: path,
            description: "Las alzas que informa cada proveedor en su MAESTRA o que se digitan a mano. Al aprobarlas pasan al acumulado de alzas.",
          },
          {
            key: "novedades",
            label: "Novedades de proveedor",
            href: `${path}?vista=novedades`,
            description: "Las referencias inactivas y las filas que el proveedor marcó (DESCONTINUADO…) en las MAESTRA cargadas, con su comunicado.",
          },
        ]}
        current={current}
        viewsLabel="Vistas de alzas de proveedor"
      />
      <CostsScreen view={current === "novedades" ? { kind: "supplier-novelties" } : { kind: "requests", basePath: path }} />
    </div>
  );
}
