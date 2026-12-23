"use client";

import { CalendarClock, CalendarX2, CircleCheck, Hourglass, type LucideIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";

import type { SupportStateFilter, SupportSummary } from "../types/support.types";

const numberFormat = new Intl.NumberFormat("es-CO");

type KpiKey = "vigente" | "por_vencer" | "programado" | "vencido";

/** `tone` is the icon's: the color the state has in the list. */
const KPIS: { key: KpiKey; label: string; help: string; icon: LucideIcon; tone: string }[] = [
  { key: "vigente", label: "Vigentes", help: "En vigencia hoy, incluidos los que están por vencer.", icon: CircleCheck, tone: "text-success" },
  {
    key: "por_vencer",
    label: "Por vencer",
    help: "Vigentes que terminan dentro de un mes: hoy más un mes calendario, ese día incluido.",
    icon: Hourglass,
    tone: "text-warning",
  },
  { key: "programado", label: "Programados", help: "Empiezan más adelante.", icon: CalendarClock, tone: "text-info" },
  { key: "vencido", label: "Vencidos", help: "Su vigencia ya terminó.", icon: CalendarX2, tone: "text-text-secondary" },
];

/**
 * How the master stands by state, with the filters above it, and the way to list each group:
 * a card filters by its state, pressed again it shows them all. «Por vencer» is part of
 * «Vigentes», so the four do not add up to the total. Plain surface with a marked
 * border: no gradient and no shares of the total (decided 2026-12-23).
 */
export default function SupportKpis({
  summary,
  active,
  onSelect,
}: {
  summary: SupportSummary | undefined;
  active: SupportStateFilter | "";
  onSelect: (state: SupportStateFilter | "") => void;
}) {
  return (
    <div role="group" aria-label="Apoyos por estado" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {KPIS.map((kpi) => {
        const pressed = active === kpi.key;
        const count = summary?.[kpi.key];
        return (
          <button
            key={kpi.key}
            type="button"
            aria-pressed={pressed}
            onClick={() => onSelect(pressed ? "" : kpi.key)}
            title={kpi.help}
            className={cn(
              "flex min-w-0 items-center justify-between gap-2 rounded-lg border-2 bg-surface px-2 py-3 text-left xl:px-4",
              "transition-colors duration-150 active:translate-y-px",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              pressed ? "border-primary bg-primary-subtle" : "border-border-control hover:bg-canvas-subtle"
            )}
          >
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{kpi.label}</span>
              <span className="block text-2xl font-semibold tabular-nums xl:text-3xl">
                {count === undefined ? "—" : numberFormat.format(count)}
              </span>
              <span className="sr-only">. {kpi.help}</span>
            </span>
            {/* Pressed, the tile turns solid: the choice does not rest on the border alone. */}
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-md max-[359px]:hidden xl:size-11",
                pressed ? "bg-primary text-text-on-primary" : cn("bg-primary-subtle", kpi.tone)
              )}
            >
              <kpi.icon className="size-5 xl:size-6" aria-hidden="true" />
            </span>
          </button>
        );
      })}
    </div>
  );
}
