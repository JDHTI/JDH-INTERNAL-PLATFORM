"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Blocks, Check, CloudOff, Loader2, Lock, RotateCcw, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { areaKeys } from "@/features/areas/hooks/use-areas";
import { masterKeys } from "@/features/masters/hooks/use-masters";
import { useSession } from "@/features/session/hooks/use-session";
import { isPlatformAdmin } from "@/features/session/types/session.types";
import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { ScrollCue } from "@/shared/components/ui/scroll-cue";
import { SearchInput } from "@/shared/components/ui/search-input";
import { useScrollHints } from "@/shared/hooks/use-scroll-hints";
import { Switch } from "@/shared/components/ui/switch";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";
import { errorMessage } from "@/shared/lib/api-client";
import { cn, foldText } from "@/shared/lib/utils";

import { adminKeys, useModuleMatrix } from "../hooks/use-admin-data";
import { resetAreaModule, setAreaModule } from "../services/admin.service";
import type {
  AreaModuleConfig,
  AreaModuleStateDto,
  GeneralMasterDto,
  ModuleMatrixDto,
  PlatformModuleDto,
} from "../types/admin.types";

type MatrixArea = ModuleMatrixDto["areas"][number];

interface Toggle {
  area: MatrixArea;
  module: PlatformModuleDto;
  state: AreaModuleStateDto;
}

const OFF: AreaModuleStateDto = { enabled: false, config: {}, is_default: true };

const stateOf = (area: MatrixArea, key: string) => area.modules[key] ?? OFF;

/**
 * A locked module never leaves its own areas, and an excluded area never gets the module: there
 * it is off and stays off.
 */
const isLockedOut = (module: PlatformModuleDto, area: MatrixArea) =>
  (module.excluded_areas ?? []).includes(area.slug) ||
  (module.locked === true && !(module.area_slugs ?? []).includes(area.slug));

type StateFilter = "all" | "on" | "off" | "changed";

const STATE_FILTERS: { key: StateFilter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "on", label: "Encendidos" },
  { key: "off", label: "Apagados" },
  { key: "changed", label: "Cambiados" },
];

const matchesState = (filter: StateFilter, state: AreaModuleStateDto) =>
  filter === "all" ||
  (filter === "on" && state.enabled) ||
  (filter === "off" && !state.enabled) ||
  (filter === "changed" && !state.is_default);

/** The modules an area can have, and how many of them it has on. */
function areaCount(area: MatrixArea, modules: PlatformModuleDto[]) {
  const open = modules.filter((module) => !isLockedOut(module, area));
  return { on: open.filter((module) => stateOf(area, module.key).enabled).length, total: open.length };
}

/** The stored masters list, or null for "every master". */
const mastersOf = (config: AreaModuleConfig) => (config.masters && config.masters.length > 0 ? config.masters : null);

/** A switch keeps the module's settings: maestros comes back on with the masters it had. */
const keptConfig = ({ module, state }: Toggle): AreaModuleConfig | null => {
  const masters = module.configurable ? mastersOf(state.config) : null;
  return masters ? { masters } : null;
};

/**
 * Which modules each area has switched on. Switching one on shows it in the
 * area's menu and lets its roles grant it; switching it off takes it away from
 * everyone in the area, leader included, while the roles keep their grants for
 * when it comes back. Only administrators switch; a moderator reads.
 */
export default function AreaModulesAdmin() {
  const queryClient = useQueryClient();
  const { data: user } = useSession();
  const canEdit = isPlatformAdmin(user?.role);
  const matrix = useModuleMatrix();
  const [selectedSlug, setSelectedSlug] = useState<string>();
  // Kept across areas: «maestros», then area after area, compares one module everywhere.
  const [moduleQuery, setModuleQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [turningOff, setTurningOff] = useState<Toggle | null>(null);
  const [configuring, setConfiguring] = useState<Toggle | null>(null);
  const [resetting, setResetting] = useState<Toggle | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const apply = async (toggle: Toggle, call: () => Promise<AreaModuleStateDto>, done: (state: AreaModuleStateDto) => string) => {
    setBusy(`${toggle.area.slug}:${toggle.module.key}`);
    setDialogError(null);
    try {
      const state = await call();
      // The menu, the role editor's catalog and the masters list all follow the switch.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.all }),
        queryClient.invalidateQueries({ queryKey: areaKeys.all }),
        queryClient.invalidateQueries({ queryKey: masterKeys.all }),
      ]);
      toast.success(done(state));
      return true;
    } catch (failure) {
      const message = errorMessage(failure);
      if (turningOff || configuring || resetting) setDialogError(message);
      else toast.error(message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = (toggle: Toggle, enabled: boolean, config: AreaModuleConfig | null) =>
    apply(
      toggle,
      () => setAreaModule(toggle.area.slug, toggle.module.key, enabled, config),
      () =>
        enabled === toggle.state.enabled
          ? `Maestros de ${toggle.area.name} actualizados`
          : `${toggle.module.label} ${enabled ? "encendido" : "apagado"} en ${toggle.area.name}`
    );

  const reset = (toggle: Toggle) =>
    apply(
      toggle,
      () => resetAreaModule(toggle.area.slug, toggle.module.key),
      (state) =>
        `${toggle.module.label} en ${toggle.area.name} volvió al valor por defecto: ${state.enabled ? "encendido" : "apagado"}`
    );

  const onSwitch = (toggle: Toggle, next: boolean) => {
    if (next) {
      void save(toggle, true, keptConfig(toggle));
    } else {
      setDialogError(null);
      setTurningOff(toggle);
    }
  };

  if (matrix.isPending) return <TableSkeleton rows={8} label="Cargando módulos por área" />;
  if (matrix.isError) {
    return (
      <StatePanel
        icon={CloudOff}
        title="No se pudieron cargar los módulos"
        tone="danger"
        action={<Button variant="outline" onClick={() => void matrix.refetch()}>Reintentar</Button>}
      >
        {errorMessage(matrix.error)}
      </StatePanel>
    );
  }

  const { modules, areas } = matrix.data;
  if (areas.length === 0) {
    return (
      <StatePanel icon={Blocks} title="Todavía no hay áreas">
        Crea un área en Áreas y equipos y aquí podrás elegir sus módulos.
      </StatePanel>
    );
  }
  const selectedArea = areas.find((area) => area.slug === selectedSlug) ?? areas[0];

  const cell = (area: MatrixArea, module: PlatformModuleDto) => {
    const state = stateOf(area, module.key);
    const toggle = { area, module, state };
    const pending = busy === `${area.slug}:${module.key}`;
    return (
      <ModuleCell
        toggle={toggle}
        canEdit={canEdit}
        pending={pending}
        onSwitch={(next) => onSwitch(toggle, next)}
        onConfigure={() => {
          setDialogError(null);
          setConfiguring(toggle);
        }}
        onReset={() => {
          setDialogError(null);
          setResetting(toggle);
        }}
      />
    );
  };

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm text-text-secondary">
        Encender un módulo lo muestra en el menú del área y deja que sus roles lo concedan; el líder y el responsable lo
        tienen de una vez. Apagarlo lo quita a todos los miembros del área, también al líder. Los permisos de los roles se
        conservan y vuelven a valer al encenderlo. «Restablecer» aparece donde alguien cambió el valor por defecto
        y lo devuelve.
        {!canEdit && " Solo un administrador puede cambiarlos."}
      </p>

      {/* One area at a time: the area on the left, its modules on the right. A matrix of
          every area by every module put dozens of switches on screen for one decision. */}
      <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <AreaPicker
          areas={areas}
          modules={modules}
          selectedSlug={selectedArea.slug}
          onSelect={setSelectedSlug}
        />
        <AreaModuleList
          area={selectedArea}
          modules={modules}
          query={moduleQuery}
          onQueryChange={setModuleQuery}
          filter={stateFilter}
          onFilterChange={setStateFilter}
          renderCell={(module) => cell(selectedArea, module)}
        />
      </div>

      <Dialog
        open={turningOff !== null}
        onOpenChange={(open) => {
          if (!open && busy === null) setTurningOff(null);
        }}
        title={turningOff ? `¿Apagar ${turningOff.module.label} en ${turningOff.area.name}?` : "Apagar módulo"}
        description="Sale del menú de todos los miembros del área, también del líder, y sus pantallas dejan de abrir. Los permisos de los roles se conservan y vuelven a valer si lo enciendes de nuevo."
      >
        <DialogError message={dialogError} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setTurningOff(null)} disabled={busy !== null}>
            Cancelar
          </Button>
          <Button
            onClick={async () => {
              if (!turningOff) return;
              if (await save(turningOff, false, keptConfig(turningOff))) setTurningOff(null);
            }}
            disabled={busy !== null}
          >
            {busy !== null && <Loader2 className="animate-spin" aria-hidden="true" />}
            Apagar
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog
        open={resetting !== null}
        onOpenChange={(open) => {
          if (!open && busy === null) setResetting(null);
        }}
        title={resetting ? `¿Restablecer ${resetting.module.label} en ${resetting.area.name}?` : "Restablecer módulo"}
        description="Vuelve al valor por defecto del área, que puede ser encendido o apagado, y se pierde la elección de maestros si la había. Los permisos de los roles no cambian."
      >
        <DialogError message={dialogError} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setResetting(null)} disabled={busy !== null}>
            Cancelar
          </Button>
          <Button
            onClick={async () => {
              if (!resetting) return;
              if (await reset(resetting)) setResetting(null);
            }}
            disabled={busy !== null}
          >
            {busy !== null && <Loader2 className="animate-spin" aria-hidden="true" />}
            Restablecer
          </Button>
        </DialogFooter>
      </Dialog>

      <MastersConfigDialog
        toggle={configuring}
        generalMasters={matrix.data.general_masters ?? []}
        busy={busy !== null}
        error={dialogError}
        onClose={() => setConfiguring(null)}
        onSave={async (masters) => {
          if (!configuring) return;
          if (await save(configuring, true, masters ? { masters } : null)) setConfiguring(null);
        }}
      />
    </div>
  );
}

/** The areas, searchable, each with how many modules it has on. */
function AreaPicker({
  areas,
  modules,
  selectedSlug,
  onSelect,
}: {
  areas: MatrixArea[];
  modules: PlatformModuleDto[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}) {
  const [query, setQuery] = useState("");
  const needle = foldText(query);
  const shown = needle ? areas.filter((area) => foldText(area.name).includes(needle)) : areas;
  // The list hides its scrollbar; the faded edge and chevron say there is more, as in Áreas y equipos.
  const { attach, hints, style, scrollPage } = useScrollHints<HTMLUListElement>();

  return (
    // Sticky on wide screens: the areas stay beside a long module list as it scrolls.
    <section aria-labelledby="module-areas-heading" className="rounded-lg border border-border bg-surface lg:sticky lg:top-4">
      <div className="space-y-2 border-b border-border p-3">
        <h2 id="module-areas-heading" className="text-sm font-semibold">
          Áreas ({areas.length})
        </h2>
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar área"
          aria-label="Buscar área"
        />
      </div>
      {shown.length === 0 ? (
        <p className="px-3 py-4 text-sm text-text-secondary">Ningún área tiene «{query.trim()}» en el nombre.</p>
      ) : (
        // Scrolls on its own past about eight areas, so the module list stays beside it.
        <div className="relative">
        <ul ref={attach} style={style} className="max-h-72 overflow-y-auto overscroll-contain no-scrollbar lg:max-h-[30rem]">
          {shown.map((area) => {
            const { on, total } = areaCount(area, modules);
            const isSelected = area.slug === selectedSlug;
            return (
              <li key={area.slug} className="border-t border-border first:border-t-0">
                <button
                  type="button"
                  onClick={() => onSelect(area.slug)}
                  aria-current={isSelected ? "true" : undefined}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors duration-150",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    isSelected ? "bg-canvas-subtle" : "hover:bg-canvas-subtle"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate", isSelected ? "font-semibold" : "font-medium")}>{area.name}</span>
                    <span className="block text-xs text-text-secondary tabular-nums">
                      {on} de {total} encendidos
                    </span>
                  </span>
                  {isSelected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
        <ScrollCue hints={hints} onScroll={scrollPage} />
        </div>
      )}
    </section>
  );
}

/**
 * The selected area's modules, one row each with its switch. The search and the
 * state chips narrow the list; modules locked to other areas go last, apart,
 * since nothing can be done with them here.
 */
function AreaModuleList({
  area,
  modules,
  query,
  onQueryChange,
  filter,
  onFilterChange,
  renderCell,
}: {
  area: MatrixArea;
  modules: PlatformModuleDto[];
  query: string;
  onQueryChange: (query: string) => void;
  filter: StateFilter;
  onFilterChange: (filter: StateFilter) => void;
  renderCell: (module: PlatformModuleDto) => React.ReactNode;
}) {
  const needle = foldText(query);
  const searched = needle
    ? modules.filter((module) => foldText(`${module.label} ${module.description}`).includes(needle))
    : modules;
  const open = searched.filter((module) => !isLockedOut(module, area));
  const locked = searched.filter((module) => isLockedOut(module, area));
  const shown = open.filter((module) => matchesState(filter, stateOf(area, module.key)));
  const showLocked = filter === "all" || filter === "off";
  const { on, total } = areaCount(area, modules);
  const isNarrowed = needle !== "" || filter !== "all";

  const row = (module: PlatformModuleDto) => (
    <li key={module.key} className="flex items-start justify-between gap-4 px-4 py-3">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{module.label}</span>
        <span className="block text-[13px] text-text-secondary">{module.description}</span>
      </span>
      {renderCell(module)}
    </li>
  );

  return (
    <section aria-labelledby="module-list-heading" className="min-w-0 rounded-lg border border-border bg-surface">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="module-list-heading" className="text-base font-semibold">
            {area.name}
          </h2>
          <p className="text-sm text-text-secondary tabular-nums">
            {on} de {total} módulos encendidos
          </p>
        </div>
        {/* The chips drop under the search when the row is too narrow for both. */}
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Buscar módulo"
            aria-label={`Buscar módulo en ${area.name}`}
            wrapperClassName="min-w-0 flex-[1_1_14rem] xl:max-w-xs"
          />
          <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
            {STATE_FILTERS.map(({ key, label }) => (
              <ToggleChip
                key={key}
                active={filter === key}
                onClick={() => onFilterChange(key)}
                count={open.filter((module) => matchesState(key, stateOf(area, module.key))).length}
              >
                {label}
              </ToggleChip>
            ))}
          </div>
        </div>
      </div>

      {shown.length === 0 && !(showLocked && locked.length > 0) ? (
        <div className="space-y-2 px-4 py-6 text-sm text-text-secondary">
          <p>
            {isNarrowed
              ? `Ningún módulo de ${area.name} coincide con la búsqueda y el estado elegidos.`
              : `${area.name} no tiene módulos disponibles.`}
          </p>
          {isNarrowed && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onQueryChange("");
                onFilterChange("all");
              }}
            >
              Quitar filtros
            </Button>
          )}
        </div>
      ) : (
        <>
          {shown.length > 0 && <ul className="divide-y divide-border">{shown.map(row)}</ul>}
          {showLocked && locked.length > 0 && (
            <div className={cn(shown.length > 0 && "border-t border-border")}>
              <h3 className="px-4 pt-3 text-[13px] font-medium text-text-secondary">
                Bloqueados para {area.name} ({locked.length})
              </h3>
              <ul className="divide-y divide-border">{locked.map(row)}</ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

const cellLink = cn(
  "inline-flex min-h-6 items-center gap-1 rounded-sm text-[13px] text-text-secondary underline-offset-2 hover:text-text-primary hover:underline",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
);

function ModuleCell({
  toggle,
  canEdit,
  pending,
  onSwitch,
  onConfigure,
  onReset,
}: {
  toggle: Toggle;
  canEdit: boolean;
  pending: boolean;
  onSwitch: (next: boolean) => void;
  onConfigure: () => void;
  onReset: () => void;
}) {
  const { area, module, state } = toggle;
  const masters = mastersOf(state.config);
  const scope = masters ? `${masters.length} ${masters.length === 1 ? "maestro" : "maestros"}` : "Todos los maestros";
  const lockedOut = isLockedOut(module, area);

  return (
    <span className="flex shrink-0 flex-col items-end gap-1.5">
      {lockedOut ? (
        <Badge
          tone="neutral"
          title={
            (module.excluded_areas ?? []).includes(area.slug)
              ? `Bloqueado: no se puede activar en ${area.name}`
              : `Bloqueado: solo se activa en ${(module.area_slugs ?? []).join(", ")}`
          }
        >
          <Lock aria-hidden="true" /> Bloqueado
        </Badge>
      ) : canEdit ? (
        <Switch
          checked={state.enabled}
          onCheckedChange={onSwitch}
          disabled={pending}
          aria-label={`${module.label} en ${area.name}`}
        />
      ) : (
        <Badge tone={state.enabled ? "success" : "neutral"}>{state.enabled ? "Encendido" : "Apagado"}</Badge>
      )}
      {module.configurable && state.enabled &&
        (canEdit ? (
          <button
            type="button"
            onClick={onConfigure}
            className={cellLink}
            aria-label={`Elegir los maestros de ${area.name}: ${scope}`}
          >
            <Settings2 className="size-3.5" aria-hidden="true" /> {scope}
          </button>
        ) : (
          <span className="text-[13px] text-text-secondary">{scope}</span>
        ))}
      {!state.is_default &&
        (canEdit ? (
          <button
            type="button"
            onClick={onReset}
            disabled={pending}
            className={cellLink}
            aria-label={`Restablecer ${module.label} en ${area.name} al valor por defecto`}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" /> Restablecer
          </button>
        ) : (
          <span className="text-[13px] text-text-secondary">Cambiado</span>
        ))}
    </span>
  );
}

/**
 * Which general masters an area's Maestros lists: every one of the standard, or
 * a list. An empty list is not "none", so it asks for one.
 */
function MastersConfigDialog({
  toggle,
  generalMasters,
  busy,
  error,
  onClose,
  onSave,
}: {
  toggle: Toggle | null;
  generalMasters: GeneralMasterDto[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (masters: string[] | null) => void;
}) {
  return (
    <Dialog
      open={toggle !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      isForm
      title={toggle ? `Maestros de ${toggle.area.name}` : "Maestros"}
      description="Lo que vean sus miembros depende además de que su rol incluya Maestros. Los datos personales solo los ve quien gestiona el módulo."
    >
      {toggle && (
        <MastersConfigForm
          key={`${toggle.area.slug}`}
          generalMasters={generalMasters}
          initial={mastersOf(toggle.state.config)}
          busy={busy}
          error={error}
          onCancel={onClose}
          onSave={onSave}
        />
      )}
    </Dialog>
  );
}

function MastersConfigForm({
  generalMasters,
  initial,
  busy,
  error,
  onCancel,
  onSave,
}: {
  generalMasters: GeneralMasterDto[];
  initial: string[] | null;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (masters: string[] | null) => void;
}) {
  const standard = generalMasters.map((master) => master.slug);
  const [everything, setEverything] = useState(initial === null);
  // A slug left from before the standard (a DWH view) is dropped: the API only takes the standard's.
  const [chosen, setChosen] = useState<Set<string>>(new Set((initial ?? []).filter((slug) => standard.includes(slug))));
  const [localError, setLocalError] = useState<string | null>(null);

  const toggleMaster = (slug: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!everything && chosen.size === 0) {
      setLocalError("Elige al menos un maestro, o deja «Todos los maestros».");
      return;
    }
    setLocalError(null);
    onSave(everything ? null : standard.filter((slug) => chosen.has(slug)));
  };

  const radioClass = "mt-0.5 size-4 accent-[var(--primary)]";

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <fieldset disabled={busy} className="min-w-0 space-y-2">
        <legend className="sr-only">Alcance</legend>
        <label className="flex cursor-pointer gap-3 text-sm">
          <input type="radio" name="scope" checked={everything} onChange={() => setEverything(true)} className={radioClass} />
          <span>
            <span className="block font-medium">Todos los maestros</span>
            <span className="block text-[13px] text-text-secondary">
              Los {generalMasters.length} del estándar, y los que se agreguen a él después.
            </span>
          </span>
        </label>
        <label className="flex cursor-pointer gap-3 text-sm">
          <input type="radio" name="scope" checked={!everything} onChange={() => setEverything(false)} className={radioClass} />
          <span className="block font-medium">Solo estos</span>
        </label>
      </fieldset>

      {!everything && (
        <fieldset disabled={busy} className="min-w-0">
          <legend className="sr-only">Maestros del área</legend>
          <ul className="divide-y divide-border rounded-md border border-border">
            {generalMasters.map((master) => (
              <li key={master.slug}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2 text-sm hover:bg-canvas-subtle">
                  <input
                    type="checkbox"
                    checked={chosen.has(master.slug)}
                    onChange={() => toggleMaster(master.slug)}
                    className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{master.label}</span>
                    <span className="block text-[13px] text-text-secondary">{master.description}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <DialogError message={localError ?? error} />
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}
