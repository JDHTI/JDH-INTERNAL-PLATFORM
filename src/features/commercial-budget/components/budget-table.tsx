"use client";

import { Fragment, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, EyeOff, History, RotateCcw, Users } from "lucide-react";

import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  ColorSwatches,
  colorStyle,
  colorTint,
  hasColor,
  PALETTE_KEYS,
  PALETTE_LABELS,
  type PaletteKey,
} from "@/shared/components/ui/palette-color";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useUpdateBudgets } from "../hooks/use-commercial-budget";
import type { TeamColors } from "../hooks/use-team-colors";
import {
  formatChange,
  formatCount,
  formatPercent,
  formatPesos,
  marginInput,
  parseMarginPoints,
  parsePesos,
  parseWhole,
  shortPeriod,
  wholeInput,
  windowLabel,
} from "../lib/format";
import {
  NO_REP,
  type BudgetBoard,
  type BudgetField,
  type Figures,
  type GroupTotals,
  type Period,
  type RepRow,
  type Totals,
} from "../types/commercial-budget.types";
import BudgetHistoryDialog from "./budget-history-dialog";

const NONE = "__none__";
const keyOf = (value: string | null) => value ?? NONE;

const th = "px-2 py-1.5 font-semibold";
const num = "whitespace-nowrap px-2 py-1 text-right tabular-nums";
/** The first cell of every column group draws the line that separates it from the one before. */
const groupStart = "border-l border-border";

const FIELD_LABELS: Record<BudgetField, string> = {
  budget_sales: "Presupuesto de venta",
  budget_margin: "Presupuesto de margen",
  budget_customers: "Presupuesto de clientes",
  budget_collection: "Presupuesto de recaudo",
};

/** The cells of one cut: sale, margin and customers. */
function FigureCells({ figures, first = false }: { figures: Figures; first?: boolean }) {
  return (
    <>
      <td className={cn(num, first && groupStart)}>{formatPesos(figures.net)}</td>
      <td className={num}>{formatPercent(figures.margin)}</td>
      <td className={num}>{formatCount(figures.customers)}</td>
    </>
  );
}

/** A subtotal (regional, team) or the total: the same columns, read-only. */
function TotalCells({ totals }: { totals: Totals }) {
  return (
    <>
      <FigureCells figures={totals.last_year} first />
      <FigureCells figures={totals.average} first />
      <FigureCells figures={totals.current} first />
      <td className={cn(num, groupStart)}>{formatPesos(totals.budget_sales)}</td>
      <td className={num}>{formatPercent(totals.budget_margin)}</td>
      <td className={num}>{formatCount(totals.budget_customers)}</td>
      <td className={num}>{formatPesos(totals.budget_collection)}</td>
      <td className={cn(num, groupStart)}>{formatChange(totals.derived.variation)}</td>
      <td className={num}>{formatPercent(totals.derived.compliance)}</td>
    </>
  );
}

interface TeamNode {
  key: string;
  label: string;
  totals: Totals | undefined;
  rows: RepRow[];
}

interface RegionalNode {
  key: string;
  label: string;
  totals: GroupTotals | undefined;
  teams: TeamNode[];
}

const pairKey = (regional: string | null, team: string | null) => `${keyOf(regional)}|${keyOf(team)}`;

/**
 * Regional → team → rep. The regional subtotals come from `groups.regional`; a team's from
 * `team_groups`, one per (regional, team): a team name can repeat in two regionals, and
 * `groups.team` would add both up. Regionals and teams follow the API's order.
 */
function buildTree(board: BudgetBoard): RegionalNode[] {
  const regionalTotals = new Map((board.groups.regional ?? []).map((group) => [keyOf(group.key), group]));
  const teamGroups = board.team_groups ?? [];
  const teamTotals = new Map(teamGroups.map((group) => [pairKey(group.regional, group.team), group]));
  const teamOrder = teamGroups.map((group) => pairKey(group.regional, group.team));
  const regionals = new Map<string, RegionalNode>();
  for (const row of board.rows) {
    const regionalKey = keyOf(row.regional);
    let regional = regionals.get(regionalKey);
    if (!regional) {
      regional = { key: regionalKey, label: row.regional ?? "Sin regional", totals: regionalTotals.get(regionalKey), teams: [] };
      regionals.set(regionalKey, regional);
    }
    const teamKey = keyOf(row.team);
    let team = regional.teams.find((item) => item.key === teamKey);
    if (!team) {
      team = { key: teamKey, label: row.team ?? "Sin equipo", totals: teamTotals.get(pairKey(row.regional, row.team)), rows: [] };
      regional.teams.push(team);
    }
    team.rows.push(row);
  }
  const order = (board.groups.regional ?? []).map((group) => keyOf(group.key));
  const tree = [...regionals.values()].sort((a, b) => rank(order, a.key) - rank(order, b.key));
  for (const regional of tree) {
    regional.teams.sort((a, b) => rank(teamOrder, `${regional.key}|${a.key}`) - rank(teamOrder, `${regional.key}|${b.key}`));
  }
  return tree;
}

const rank = (order: string[], key: string) => {
  const index = order.indexOf(key);
  return index === -1 ? order.length : index;
};

const regionalFold = (regional: string) => `r:${regional}`;
const teamFold = (regional: string, team: string) => `t:${regional}|${team}`;

/** Every group of the month as the filters leave it: what «Colapsar todo» folds. */
export function foldKeys(board: BudgetBoard): string[] {
  return buildTree(board).flatMap((regional) => [regionalFold(regional.key), ...regional.teams.map((team) => teamFold(regional.key, team.key))]);
}

export interface Folding {
  folded: Set<string>;
  toggle: (key: string) => void;
  foldAll: (keys: string[]) => void;
  expandAll: () => void;
}

/** Folded groups; everything starts open. It lives above the table, next to the filters. */
export function useFolding(): Folding {
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setFolded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return { folded, toggle, foldAll: (keys) => setFolded(new Set(keys)), expandAll: () => setFolded(new Set()) };
}

/**
 * The month by rep, grouped regional → team, each group with its subtotal and the company total
 * at the bottom. Four column groups: the same month last year, the average of the three before,
 * the month, and the budget (editable for whoever fills it while the month is open); then the
 * variation against last year and the compliance. The rep column stays pinned when it scrolls.
 */
export default function BudgetTable({
  board,
  editable,
  canHide,
  folding,
  teamColors,
  onHide,
}: {
  board: BudgetBoard;
  editable: boolean;
  /** Offer «Ocultar» on each rep: `can_manage` and an open month. */
  canHide: boolean;
  folding: Folding;
  teamColors: TeamColors;
  onHide: (row: RepRow) => void;
}) {
  const { folded, toggle } = folding;
  const [history, setHistory] = useState<RepRow | null>(null);
  const period = board.period.period;

  if (board.rows.length === 0) {
    return (
      <StatePanel icon={Users} title="Ningún vendedor con estos filtros">
        Quita algún filtro o cambia la búsqueda.
      </StatePanel>
    );
  }

  const tree = buildTree(board);
  const averageLabel = `Promedio ${windowLabel(board.window.previous)}`;
  const pinned = "sticky left-0 z-[1]";

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[86rem] text-left text-[13px]">
          <caption className="sr-only">Presupuesto comercial de {period} por regional, equipo y vendedor</caption>
          <thead className="bg-canvas-subtle text-[11px] uppercase tracking-[0.06em] text-text-secondary">
            <tr>
              <th scope="col" rowSpan={2} className={cn(th, pinned, "w-64 border-r border-border bg-canvas-subtle align-bottom")}>
                Vendedor
              </th>
              <th scope="colgroup" colSpan={3} className={cn(th, groupStart, "text-center")}>
                {shortPeriod(board.window.last_year)}
              </th>
              <th scope="colgroup" colSpan={3} className={cn(th, groupStart, "text-center")}>
                {averageLabel}
              </th>
              <th scope="colgroup" colSpan={3} className={cn(th, groupStart, "text-center")}>
                {shortPeriod(board.window.current)}
              </th>
              <th scope="colgroup" colSpan={4} className={cn(th, groupStart, "text-center")}>
                Ppto
              </th>
              <th scope="col" rowSpan={2} className={cn(th, groupStart, "text-right align-bottom")} title="Presupuesto de venta contra la venta del mismo mes del año anterior">
                % var. LY
              </th>
              <th scope="col" rowSpan={2} className={cn(th, "text-right align-bottom")} title="Venta del mes contra su presupuesto">
                % cumpl.
              </th>
            </tr>
            <tr>
              {[0, 1, 2].map((group) => (
                <SubHeaders key={group} labels={["Venta", "Margen", "Clientes"]} />
              ))}
              <SubHeaders labels={["Venta", "% margen", "# clientes", "Recaudo"]} />
            </tr>
          </thead>
          {tree.map((regional) => {
            const regionalKey = regionalFold(regional.key);
            const regionalOpen = !folded.has(regionalKey);
            return (
              <tbody key={regional.key} className="border-t border-border">
                <GroupRow
                  level="regional"
                  label={regional.label}
                  totals={regional.totals}
                  open={regionalOpen}
                  onToggle={() => toggle(regionalKey)}
                  count={regional.teams.reduce((sum, team) => sum + team.rows.length, 0)}
                />
                {regionalOpen &&
                  regional.teams.map((team) => {
                    const teamKey = teamFold(regional.key, team.key);
                    const teamOpen = !folded.has(teamKey);
                    // Rows with no team take no color: «Sin equipo» is not a team.
                    const teamName = team.key === NONE ? null : team.label;
                    const color = teamColors.colorOf(teamName);
                    return (
                      <Fragment key={teamKey}>
                        <GroupRow
                          level="team"
                          label={team.label}
                          totals={team.totals}
                          open={teamOpen}
                          onToggle={() => toggle(teamKey)}
                          count={team.rows.length}
                          color={color}
                          colorControl={color && teamName ? <TeamColorPicker team={teamName} color={color} teamColors={teamColors} /> : null}
                        />
                        {teamOpen &&
                          team.rows.map((row) => (
                            <RepRowView
                              key={row.salesperson_code}
                              row={row}
                              period={period}
                              editable={editable && row.salesperson_code !== NO_REP}
                              canHide={canHide && row.salesperson_code !== NO_REP && !row.hidden}
                              color={color}
                              onHistory={() => setHistory(row)}
                              onHide={() => onHide(row)}
                            />
                          ))}
                      </Fragment>
                    );
                  })}
              </tbody>
            );
          })}
          <tfoot className="border-t-2 border-border-control bg-canvas-subtle font-semibold">
            <tr>
              <th scope="row" className={cn("px-2 py-1.5 text-left", pinned, "border-r border-border bg-canvas-subtle")}>
                Total · {formatCount(board.totals.rows)} vendedores
              </th>
              <TotalCells totals={board.totals} />
            </tr>
          </tfoot>
        </table>
      </div>
      <BudgetHistoryDialog period={period} rep={history} onClose={() => setHistory(null)} />
    </>
  );
}

function SubHeaders({ labels }: { labels: string[] }) {
  return (
    <>
      {labels.map((label, index) => (
        <th key={label} scope="col" className={cn(th, "text-right", index === 0 && groupStart)}>
          {label}
        </th>
      ))}
    </>
  );
}

function GroupRow({
  level,
  label,
  totals,
  open,
  onToggle,
  count,
  color = null,
  colorControl = null,
}: {
  level: "regional" | "team";
  label: string;
  totals: Totals | undefined;
  open: boolean;
  onToggle: () => void;
  count: number;
  /** A team's color: the row takes its tint (DESIGN.md §7.7); the figures stay in text color. */
  color?: PaletteKey | null;
  colorControl?: React.ReactNode;
}) {
  const regional = level === "regional";
  return (
    <tr
      style={colorStyle(color)}
      className={cn(regional ? "bg-canvas-subtle font-semibold" : "font-medium", color && colorTint, "border-t border-border")}
    >
      <th
        scope="rowgroup"
        className={cn(
          "sticky left-0 z-[1] border-r border-border px-2 py-1.5 text-left",
          regional ? "bg-canvas-subtle" : color ? colorTint : "bg-surface"
        )}
      >
        <div className={cn("flex min-w-0 items-center gap-1", !regional && "pl-4")}>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="flex min-w-0 flex-1 items-center gap-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
          >
            {/* On a tint only --text-primary is measured to pass AA (DESIGN.md §7.7). */}
            <ChevronDown
              className={cn("size-4 shrink-0 transition-transform duration-150", color ? "text-text-primary" : "text-text-secondary", !open && "-rotate-90")}
              aria-hidden="true"
            />
            <span className="min-w-0 truncate" title={label}>{label}</span>
            <span className={cn("shrink-0 text-xs font-normal tabular-nums", color ? "text-text-primary" : "text-text-secondary")}>· {formatCount(count)}</span>
          </button>
          {colorControl}
        </div>
      </th>
      {totals ? <TotalCells totals={totals} /> : <td colSpan={15} />}
    </tr>
  );
}

const iconButton =
  "flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-11";

function RepRowView({
  row,
  period,
  editable,
  canHide,
  color,
  onHistory,
  onHide,
}: {
  row: RepRow;
  period: Period;
  editable: boolean;
  canHide: boolean;
  /** The team's color, drawn as an edge on the rep's name cell. */
  color: PaletteKey | null;
  onHistory: () => void;
  onHide: () => void;
}) {
  const name = row.name ?? row.salesperson_code;
  const noRep = row.salesperson_code === NO_REP;
  const months = row.average.months;
  return (
    <tr className="group border-t border-border hover:bg-primary-subtle">
      <th
        scope="row"
        style={colorStyle(color)}
        className={cn(
          "sticky left-0 z-[1] border-r border-border bg-surface px-2 py-1 pl-9 text-left font-normal group-hover:bg-[image:linear-gradient(var(--primary-subtle),var(--primary-subtle))]",
          color && "shadow-[inset_4px_0_0_var(--item-color)]"
        )}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="min-w-0 flex-1">
            <span className="block truncate font-medium" title={name}>{name}</span>
            <span className="flex items-center gap-1.5 text-xs text-text-secondary">
              {!noRep && <span className="font-mono">{row.salesperson_code}</span>}
              {!row.is_active && (
                <Badge tone="neutral" className="px-1 py-0 text-[11px]">
                  Inactivo
                </Badge>
              )}
              {row.hidden && (
                <Badge tone="neutral" className="px-1 py-0 text-[11px]" title="Está en la lista de ocultos, pero se movió este mes: cuenta en el presupuesto">
                  Oculto
                </Badge>
              )}
            </span>
          </div>
          {canHide && (
            <button type="button" onClick={onHide} aria-label={`Ocultar a ${name}`} title="Ocultar vendedor" className={iconButton}>
              <EyeOff className="size-4" aria-hidden="true" />
            </button>
          )}
          {!noRep && (
            <button
              type="button"
              onClick={onHistory}
              aria-label={`Historial del presupuesto de ${name}`}
              title="Historial del presupuesto"
              className={iconButton}
            >
              <History className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </th>
      <FigureCells figures={row.last_year} first />
      <td className={cn(num, groupStart)} title={months ? `Promedio de ${months} ${months === 1 ? "mes" : "meses"} con venta` : undefined}>
        {formatPesos(row.average.net)}
      </td>
      <td className={num}>{formatPercent(row.average.margin)}</td>
      <td className={num}>{formatCount(row.average.customers)}</td>
      <FigureCells figures={row.current} first />
      {(["budget_sales", "budget_margin", "budget_customers", "budget_collection"] as const).map((field, index) => (
        <td key={field} className={cn("px-1.5 py-1 text-right", index === 0 && groupStart)}>
          <BudgetCell period={period} row={row} field={field} editable={editable} />
        </td>
      ))}
      <td className={cn(num, groupStart)}>{formatChange(row.derived.variation)}</td>
      <td className={num}>{formatPercent(row.derived.compliance)}</td>
    </tr>
  );
}

/** The swatch on a team's subtotal: pick its color from the palette, or go back to the automatic one. */
function TeamColorPicker({ team, color, teamColors }: { team: string; color: PaletteKey; teamColors: TeamColors }) {
  const custom = teamColors.isCustom(team);
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Color del equipo ${team}: ${PALETTE_LABELS[color]}. Cambiar`}
        title="Cambiar el color del equipo"
        className="flex size-7 shrink-0 items-center justify-center rounded-sm hover:bg-canvas-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-11"
      >
        <span aria-hidden="true" style={colorStyle(color)} className="size-3 rounded-full bg-[var(--item-color)] ring-1 ring-border-control" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-50">
          <Popover.Popup className="w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface-raised p-4 text-left text-text-primary shadow-modal outline-none">
            <Popover.Title className="truncate text-sm font-semibold">{team}</Popover.Title>
            <Popover.Description className="mt-0.5 text-[13px] font-normal text-text-secondary">
              Solo en tu navegador. {custom ? "Elegiste este color." : "Color automático, el mismo para todos."}
            </Popover.Description>
            <div className="mt-3 font-normal">
              <ColorSwatches
                legend="Color"
                value={color}
                onChange={(next) => hasColor(next) && teamColors.setColor(team, next)}
                options={PALETTE_KEYS.map((key) => ({ value: key, label: PALETTE_LABELS[key] }))}
              />
            </div>
            {custom && (
              <Button variant="ghost" size="sm" className="mt-3 max-md:h-11" onClick={() => teamColors.reset(team)}>
                <RotateCcw aria-hidden="true" /> Restablecer
              </Button>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

const PARSE_ERROR: Record<BudgetField, string> = {
  budget_sales: "Escribe la venta en pesos enteros, sin decimales.",
  budget_margin: "Escribe el margen en puntos, entre −100 y 100: 18 o 18,5.",
  budget_customers: "Escribe los clientes en números enteros.",
  budget_collection: "Escribe el recaudo en pesos enteros, sin decimales.",
};

function parseField(field: BudgetField, text: string): string | number | null | undefined {
  if (field === "budget_margin") return parseMarginPoints(text);
  if (field === "budget_customers") return parseWhole(text);
  return parsePesos(text);
}

function shownValue(field: BudgetField, row: RepRow): string {
  const value = row.budget?.[field] ?? null;
  if (field === "budget_margin") return formatPercent(value as string | null);
  if (field === "budget_customers") return formatCount(value as number | null);
  return formatPesos(value as string | null);
}

/**
 * One budget field of one rep, saved when the field is left or with Enter; empty clears it and
 * Escape puts the saved value back. Only that field goes, with the version read, so two people
 * filling different fields of the same rep do not overwrite each other; a 409 reloads the month.
 */
function BudgetCell({ period, row, field, editable }: { period: Period; row: RepRow; field: BudgetField; editable: boolean }) {
  const save = useUpdateBudgets(period);
  const value = row.budget?.[field] ?? null;
  const stored = field === "budget_margin" ? marginInput(value as string | null) : wholeInput(value);
  const [text, setText] = useState(stored);
  const [synced, setSynced] = useState(stored);
  const [error, setError] = useState<string | null>(null);
  if (stored !== synced) {
    // The budget changed on the server (a workbook, another person): show its value.
    setSynced(stored);
    setText(stored);
  }

  if (!editable) return <span className="whitespace-nowrap px-0.5 tabular-nums">{shownValue(field, row)}</span>;

  const name = row.name ?? row.salesperson_code;
  const commit = () => {
    if (text.trim() === stored) {
      setError(null);
      return;
    }
    const parsed = parseField(field, text);
    if (parsed === undefined) {
      setError(PARSE_ERROR[field]);
      return;
    }
    setError(null);
    save.mutate(
      { items: [{ salesperson_code: row.salesperson_code, ...(row.budget ? { version: row.budget.version } : {}), [field]: parsed }] },
      { onError: (failure) => setError(errorMessage(failure)) }
    );
  };

  return (
    <div className="space-y-0.5">
      <div className="relative">
        <Input
          inputMode={field === "budget_margin" ? "decimal" : "numeric"}
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              setText(stored);
              setError(null);
            }
          }}
          disabled={save.isPending}
          placeholder="—"
          aria-label={`${FIELD_LABELS[field]} de ${name}${field === "budget_margin" ? ", en puntos" : ""}`}
          aria-invalid={error ? true : undefined}
          title={error ?? undefined}
          className={cn(
            "h-7 w-full bg-surface text-right text-[13px] tabular-nums max-md:h-11",
            field === "budget_margin" ? "min-w-16 pr-5" : field === "budget_customers" ? "min-w-14" : "min-w-28",
            error && "border-danger"
          )}
        />
        {field === "budget_margin" && (
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-text-secondary" aria-hidden="true">
            %
          </span>
        )}
      </div>
      {error && (
        <span role="alert" className="block max-w-40 text-left text-xs leading-tight text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
