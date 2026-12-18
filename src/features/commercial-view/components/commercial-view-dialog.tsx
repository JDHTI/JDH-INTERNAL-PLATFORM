"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";

import { Badge } from "@/shared/components/ui/badge";
import { Dialog, DialogError } from "@/shared/components/ui/dialog";
import { SearchInput } from "@/shared/components/ui/search-input";
import { ViewTab } from "@/shared/components/ui/view-tab";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useCommercialViewPeople, useStartCommercialView } from "../hooks/use-commercial-view";
import { COMMERCIAL_VIEW_KINDS, type CommercialViewKind } from "../types/commercial-view.types";

const LIST_ID = "commercial-view-people";

/** Picks the seller, coordinator or director to see Comercial as. */
export function CommercialViewDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [kind, setKind] = useState<CommercialViewKind>("seller");
  const [query, setQuery] = useState("");
  const people = useCommercialViewPeople(kind, query, open);
  const start = useStartCommercialView();
  const chosen = start.isPending || start.isSuccess ? start.variables : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!start.isPending) onOpenChange(next);
      }}
      title="Vista comercial"
      description="Ves Comercial como esa persona: su menú, sus permisos y sus clientes. Lo que hagas queda a tu nombre. La vista dura 8 horas."
    >
      <div className="flex flex-col gap-3">
        <div role="tablist" aria-label="Tipo de persona" className="flex gap-1 border-b border-border">
          {COMMERCIAL_VIEW_KINDS.map((option) => (
            <ViewTab
              key={option.value}
              selected={kind === option.value}
              onSelect={() => setKind(option.value)}
              controls={LIST_ID}
            >
              {option.label}
            </ViewTab>
          ))}
        </div>

        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nombre o código"
          aria-label="Buscar por nombre o código"
          autoFocus
        />

        <DialogError message={start.isError ? errorMessage(start.error) : null} />

        <div id={LIST_ID} role="tabpanel" aria-busy={people.isFetching}>
          {people.isPending ? (
            <p className="py-6 text-center text-sm text-text-secondary">Buscando…</p>
          ) : people.isError ? (
            <DialogError message={errorMessage(people.error)} />
          ) : people.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-secondary">Nadie coincide con la búsqueda.</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {people.data.map((person) => {
                const isChosen = chosen?.kind === person.kind && chosen.code === person.code;
                return (
                  <li key={`${person.kind}-${person.code}`}>
                    <button
                      type="button"
                      disabled={chosen !== undefined}
                      onClick={() => start.mutate({ kind: person.kind, code: person.code })}
                      className={cn(
                        "flex w-full items-center gap-3 px-3 py-2 text-left transition-colors",
                        "hover:bg-canvas-subtle disabled:cursor-default disabled:hover:bg-transparent",
                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{person.name ?? "Sin nombre"}</span>
                        <span className="block truncate text-xs text-text-secondary">
                          {person.code}
                          {person.team ? ` · ${person.team}` : ""}
                        </span>
                      </span>
                      {!person.has_user && (
                        <Badge title="No tiene usuario en la plataforma: la vista usa el rol de Comercial de su tipo">
                          Sin usuario
                        </Badge>
                      )}
                      {isChosen && <LoaderCircle className="size-4 animate-spin text-text-secondary" aria-label="Entrando" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}
