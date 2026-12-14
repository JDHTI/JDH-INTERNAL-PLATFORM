"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudOff, Lock } from "lucide-react";

import PageHeader from "@/shared/components/page-header";
import StatePanel from "@/shared/components/state-panel";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { DATTA_GO } from "@/shared/config/datta-go";

/**
 * `/workspace` when there is no area to open: the person takes part in none,
 * or `GET /areas` failed. Everyone else never sees this page, because the
 * server sends them straight to their default area.
 */
export default function WorkspaceUnavailable({ reason }: { reason: "none" | "error" }) {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  return (
    <div className="space-y-6">
      <PageHeader title={DATTA_GO.name} description={DATTA_GO.description} />

      {reason === "error" ? (
        <StatePanel
          icon={CloudOff}
          title="No se pudieron cargar tus áreas"
          tone="danger"
          action={
            <Button variant="outline" onClick={() => startRetry(() => router.refresh())} disabled={retrying}>
              {retrying ? "Reintentando…" : "Reintentar"}
            </Button>
          }
        >
          La plataforma no respondió. Si vuelve a pasar, avísale a TI.
        </StatePanel>
      ) : (
        <StatePanel
          icon={Lock}
          title="Aún no participas en ninguna área"
          action={
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Volver a PIPOL
            </Link>
          }
        >
          El responsable de un área o un administrador de la plataforma puede agregarte. La intranet
          sigue disponible mientras tanto.
        </StatePanel>
      )}
    </div>
  );
}
