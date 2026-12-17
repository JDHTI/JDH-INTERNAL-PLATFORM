"use client";

import { useState } from "react";
import { Palette, RotateCcw } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogFooter } from "@/shared/components/ui/dialog";
import { colorStyle, PALETTE_KEYS, PALETTE_LABELS, type PaletteKey } from "@/shared/components/ui/palette-color";
import { Switch } from "@/shared/components/ui/switch";
import { cn } from "@/shared/lib/utils";

import { autoColor, type TeamColors } from "../hooks/use-team-colors";

/**
 * «Colores de equipo»: turn the colors on or off and pick each team's, out of the table so the
 * table only paints. Saved in this browser only (`useTeamColors`).
 */
export default function TeamColorsDialog({ teams, teamColors }: { teams: string[]; teamColors: TeamColors }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className="max-md:h-11" onClick={() => setOpen(true)}>
        <Palette aria-hidden="true" /> Colores de equipo
        <span className="text-text-secondary">· {teamColors.enabled ? "Activos" : "Apagados"}</span>
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Colores de equipo"
        description="Pintan el subtotal de cada equipo y el borde de sus vendedores. Se guardan solo en este navegador."
      >
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium max-md:min-h-11">
          <Switch checked={teamColors.enabled} onCheckedChange={teamColors.setEnabled} />
          Pintar los equipos en la tabla
        </label>

        {teams.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">No hay equipos con estos filtros.</p>
        ) : (
          <ul className={cn("mt-4 divide-y divide-border border-y border-border", !teamColors.enabled && "opacity-60")}>
            {teams.map((team) => (
              <TeamRow key={team} team={team} teamColors={teamColors} />
            ))}
          </ul>
        )}
        {!teamColors.enabled && teams.length > 0 && (
          <p className="mt-2 text-xs text-text-secondary">Puedes elegir los colores ahora; se ven en la tabla al activarlos.</p>
        )}

        <DialogFooter>
          <Button onClick={() => setOpen(false)}>Listo</Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}

/** One team: its name, the palette as radios, and back to the automatic color when changed. */
function TeamRow({ team, teamColors }: { team: string; teamColors: TeamColors }) {
  const custom = teamColors.isCustom(team);
  const color = teamColors.colorFor(team);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={team}>{team}</p>
        <p className="text-xs text-text-secondary">{custom ? `Elegido: ${PALETTE_LABELS[color]}` : `Automático: ${PALETTE_LABELS[color]}`}</p>
      </div>
      <fieldset className="flex items-center gap-1">
        <legend className="sr-only">Color de {team}</legend>
        {PALETTE_KEYS.map((key) => (
          <Swatch key={key} team={team} color={key} selected={key === color} onPick={() => teamColors.setColor(team, key)} />
        ))}
      </fieldset>
      <Button
        variant="ghost"
        size="sm"
        className={cn("max-md:h-11", !custom && "invisible")}
        onClick={() => teamColors.reset(team)}
        aria-label={`Volver al color automático de ${team}`}
        title="Volver al color automático"
        tabIndex={custom ? undefined : -1}
      >
        <RotateCcw aria-hidden="true" />
      </Button>
    </li>
  );
}

/** A palette color as a radio: the name goes to the screen reader and the tooltip. */
function Swatch({ team, color, selected, onPick }: { team: string; color: PaletteKey; selected: boolean; onPick: () => void }) {
  const automatic = color === autoColor(team);
  const label = `${PALETTE_LABELS[color]}${automatic ? " (automático)" : ""}`;
  return (
    <label
      title={label}
      style={colorStyle(color)}
      className={cn(
        "flex size-6 cursor-pointer items-center justify-center rounded-full bg-[var(--item-color)] max-md:size-9",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        selected ? "ring-2 ring-text-primary ring-offset-2 ring-offset-surface" : "ring-1 ring-border-control"
      )}
    >
      <input type="radio" name={`color-${team}`} value={color} checked={selected} onChange={onPick} className="sr-only" />
      <span className="sr-only">{label}</span>
    </label>
  );
}
