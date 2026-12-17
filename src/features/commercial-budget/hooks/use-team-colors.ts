"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { hasColor, PALETTE_KEYS, type PaletteKey } from "@/shared/components/ui/palette-color";

/**
 * Team colors on the budget table: each person's own, in this browser only. Off by default;
 * on, every team gets a palette color derived from its name (the same one on every visit and
 * for everyone) unless the person picked another.
 */
const STORAGE_KEY = "presupuesto-comercial:team-colors";

interface Stored {
  enabled: boolean;
  overrides: Record<string, PaletteKey>;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const read = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

function parse(raw: string | null): Stored {
  if (!raw) return { enabled: false, overrides: {} };
  try {
    const value = JSON.parse(raw) as Partial<Stored>;
    const overrides: Record<string, PaletteKey> = {};
    for (const [team, color] of Object.entries(value.overrides ?? {})) if (hasColor(color)) overrides[team] = color;
    return { enabled: value.enabled === true, overrides };
  } catch {
    return { enabled: false, overrides: {} };
  }
}

function write(next: Stored) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode or a full storage: the choice lasts until the page reloads.
  }
  for (const listener of listeners) listener();
}

/** FNV-1a: a stable index from the team name. */
export function autoColor(team: string): PaletteKey {
  let hash = 0x811c9dc5;
  for (let index = 0; index < team.length; index += 1) {
    hash ^= team.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return PALETTE_KEYS[(hash >>> 0) % PALETTE_KEYS.length];
}

export interface TeamColors {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  /** The team's color, or null when colors are off or the row has no team. */
  colorOf: (team: string | null) => PaletteKey | null;
  /** The team's color whether colors are on or off: what «Colores de equipo» shows. */
  colorFor: (team: string) => PaletteKey;
  isCustom: (team: string) => boolean;
  setColor: (team: string, color: PaletteKey) => void;
  reset: (team: string) => void;
}

export function useTeamColors(): TeamColors {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const stored = useMemo(() => parse(raw), [raw]);

  const update = useCallback((change: (current: Stored) => Stored) => write(change(parse(read()))), []);

  return {
    enabled: stored.enabled,
    setEnabled: (enabled) => update((current) => ({ ...current, enabled })),
    colorOf: (team) => (stored.enabled && team ? (stored.overrides[team] ?? autoColor(team)) : null),
    colorFor: (team) => stored.overrides[team] ?? autoColor(team),
    isCustom: (team) => team in stored.overrides,
    setColor: (team, color) =>
      update((current) => {
        const overrides = { ...current.overrides };
        // Picking the automatic color is the same as resetting: nothing to remember.
        if (color === autoColor(team)) delete overrides[team];
        else overrides[team] = color;
        return { ...current, overrides };
      }),
    reset: (team) =>
      update((current) => {
        const overrides = { ...current.overrides };
        delete overrides[team];
        return { ...current, overrides };
      }),
  };
}
