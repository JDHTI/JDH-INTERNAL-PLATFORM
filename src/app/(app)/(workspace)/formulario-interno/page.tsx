import type { Metadata } from "next";

import InternalPqrsfForm from "@/features/pqrsf-public/components/internal-pqrsf-form";

export const metadata: Metadata = { title: "Formulario interno" };

/**
 * Outside any area on purpose: any signed-in collaborator reports a producto o
 * servicio no conforme, with or without the PQRSF module (the API only asks for
 * a session). The workspace layout already requires one.
 */
export default function InternalFormPage() {
  return <InternalPqrsfForm />;
}
