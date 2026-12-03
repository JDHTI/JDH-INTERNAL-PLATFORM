"use client";

import { useSession } from "@/features/session/hooks/use-session";
import PageHeader from "@/shared/components/page-header";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";

import { INTERNAL_FORM_PATH } from "../lib/paths";
import PqrsfIntakeForm from "./public-pqrsf-form";

/**
 * «Formulario interno»: a collaborator reports a producto o servicio no
 * conforme with their session. It is the public form in `internal` mode, so
 * both keep the same rules; the workspace supplies the page around it.
 */
export default function InternalPqrsfForm() {
  useBreadcrumbLabel(INTERNAL_FORM_PATH, "Formulario interno");
  const { data: user } = useSession();
  const reporter = user ? { name: user.displayName, email: user.email } : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Formulario interno"
        description="Registra un producto o servicio no conforme. Tu nombre y tu correo se toman de tu sesión, y el radicado te llega por correo."
      />
      <PqrsfIntakeForm mode="internal" reporter={reporter} />
    </div>
  );
}
