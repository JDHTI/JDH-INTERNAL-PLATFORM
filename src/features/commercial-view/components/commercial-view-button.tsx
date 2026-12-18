"use client";

import { useState } from "react";
import { UserRoundSearch } from "lucide-react";

import { headerIconButtonClass } from "@/shared/components/layout/header/header-icon-button";

import { useCommercialViewState } from "../hooks/use-commercial-view";
import { CommercialViewDialog } from "./commercial-view-dialog";

/** The way into the commercial view, in the workspace header. Only for BI and platform admins. */
export function CommercialViewButton() {
  const { data } = useCommercialViewState();
  const [open, setOpen] = useState(false);

  if (!data?.can_use) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={headerIconButtonClass}
        aria-label="Vista comercial"
        title="Vista comercial: ver Comercial como un vendedor, coordinador o director"
      >
        <UserRoundSearch className="size-4" />
      </button>
      {open && <CommercialViewDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
