"use client";

import { Fragment } from "react";
import { ChevronDown, Loader2 } from "lucide-react";

import SortHeader from "@/shared/components/sort-header";
import { Button } from "@/shared/components/ui/button";
import { useStickyHead } from "@/shared/hooks/use-sticky-head";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useLevel, type LevelQuery } from "../hooks/use-sales-tracking";
import { DEFAULT_SORT } from "../hooks/use-tracking-view";
import { valueName } from "../lib/fields";
import { MEASURES, PHONE_COLUMNS, measureCell, type MeasureColumn, type MeasureContext, type TrackingSort } from "../lib/measures";
import type { LevelRow, Measures } from "../types/sales-tracking.types";

type LevelResult = ReturnType<typeof useLevel>;

/** An open row by the fields and values down to it: changing a field below keeps it open. */
export const pathKey = (levels: string[], path: string[]) => JSON.stringify(path.map((value, index) => [levels[index], value]));

export interface TrackingTableProps {
  query: LevelQuery;
  /** The first level, already read by the screen. */
  root: LevelResult;
  /** The fields' names, in the order of the levels. */
  levelNames: string[];
  context: MeasureContext;
  open: ReadonlySet<string>;
  onToggle: (key: string) => void;
}

// Tight on purpose: with the default columns and the sidebar open the table fits 1366, 1440 and
// 1536px (Full HD at 125 %), and only a table that fits keeps its header at the top.
const num = "whitespace-nowrap px-1.5 py-1.5 text-right tabular-nums";
const pinned = "sticky left-0 z-[1]";
const nameWidth = "w-48 min-w-48 max-w-48 min-[1440px]:w-64 min-[1440px]:max-w-64 2xl:w-80 2xl:max-w-80 min-[1800px]:w-96 min-[1800px]:max-w-96";
/** Long names (suppliers, products) take a second line before they are cut. */
const nameText = "line-clamp-2 min-w-0 leading-tight break-words";
const tableIndent = ["pl-2", "pl-6", "pl-10"];

const rowsOf = (result: LevelResult): LevelRow[] => result.data?.pages.flatMap((page) => page.items) ?? [];

/**
 * Every row opens into the next level, read when it is opened. The total goes first: the rows go
 * on for as long as people open them. From md up; `TrackingList` is the phone's.
 */
export function TrackingTable({
  columns,
  sort,
  descending,
  onSort,
  ...tree
}: TrackingTableProps & {
  columns: MeasureColumn[];
  sort: TrackingSort;
  descending: boolean;
  onSort: (sort: TrackingSort, descending: boolean) => void;
}) {
  const { boxRef, tableRef, sentinelRef, fits, stuck } = useStickyHead();
  const { root, levelNames, context } = tree;
  const total = root.data?.pages[0]?.total ?? null;
  const sortProps = {
    sort,
    order: descending ? ("desc" as const) : ("asc" as const),
    onSort: (field: TrackingSort, order: "asc" | "desc") => onSort(field, order === "desc"),
    onReset: () => onSort(DEFAULT_SORT.sort, DEFAULT_SORT.descending),
  };

  return (
    <div ref={boxRef} className={cn("hidden rounded-lg border border-border bg-surface md:block", fits ? "overflow-x-clip" : "overflow-x-auto")}>
      <div ref={sentinelRef} aria-hidden="true" />
      <table ref={tableRef} className="w-full text-left text-[13px]">
        <caption className="sr-only">Ventas del mes por {levelNames.join(", ")}</caption>
        <thead
          data-stuck={stuck || undefined}
          className="sticky -top-6 z-10 bg-canvas-subtle text-[11px] font-semibold tracking-[0.06em] text-text-secondary uppercase data-[stuck]:shadow-[0_1px_0_var(--border)]"
        >
          <tr>
            <SortHeader label={levelNames.join(" › ")} fields={[["label", "Nombre"]]} className={cn(pinned, nameWidth, "bg-canvas-subtle [&_button]:text-left")} {...sortProps} />
            {columns.map((column) => (
              <SortHeader key={column.key} label={column.header} title={column.help} fields={[[column.key, column.name]]} className="px-1.5 text-right [&_button]:text-right" {...sortProps} />
            ))}
          </tr>
        </thead>
        <tbody>
          {total && (
            <tr className={cn("border-t border-border bg-canvas-subtle font-semibold", root.isPlaceholderData && "opacity-60")}>
              <th scope="row" className={cn(pinned, "bg-canvas-subtle px-2 py-1.5 text-left")}>
                Total
              </th>
              <FigureCells row={total} columns={columns} context={context} />
            </tr>
          )}
          <TableLevel result={root} path={[]} columns={columns} {...tree} />
        </tbody>
      </table>
    </div>
  );
}

type TreeProps = TrackingTableProps & { columns: MeasureColumn[]; path: string[] };

function TableBranch(props: TreeProps) {
  return <TableLevel {...props} result={useLevel(props.query, props.path)} />;
}

function TableLevel({ result, ...tree }: TreeProps & { result: LevelResult }) {
  const { query, columns, context, open, onToggle, path } = tree;
  const depth = path.length;
  const indent = tableIndent[depth] ?? tableIndent[2];
  const across = columns.length + 1;
  const opens = depth + 1 < query.levels.length;

  if (result.isPending) {
    return [0, 1, 2].map((item) => (
      <tr key={item} className="border-t border-border" aria-busy="true">
        <td colSpan={across} className={cn("py-1.5 pr-2", indent)}>
          <div className="h-5 animate-pulse rounded-sm bg-canvas-subtle" />
          {item === 0 && <span className="sr-only">Cargando</span>}
        </td>
      </tr>
    ));
  }
  if (!result.data) {
    return (
      <tr className="border-t border-border">
        <td colSpan={across} className={cn("py-2 pr-2", indent)}>
          <LoadError result={result} />
        </td>
      </tr>
    );
  }
  const rows = rowsOf(result);
  return (
    <>
      {rows.map((row) => {
        const own = [...path, row.value];
        const key = pathKey(query.levels, own);
        const isOpen = opens && open.has(key);
        const name = valueName(row.value, row.label);
        return (
          <Fragment key={row.value}>
            <tr className={cn("group border-t border-border hover:bg-primary-subtle", result.isPlaceholderData && "opacity-60")}>
              <th
                scope="row"
                className={cn(
                  pinned,
                  nameWidth,
                  "bg-surface py-1 pr-2 text-left group-hover:bg-[image:linear-gradient(var(--primary-subtle),var(--primary-subtle))]",
                  indent,
                  depth === 0 && opens ? "font-medium" : "font-normal"
                )}
              >
                {opens ? (
                  <button
                    type="button"
                    onClick={() => onToggle(key)}
                    aria-expanded={isOpen}
                    title={name}
                    className="flex min-h-7 w-full items-center gap-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <ChevronDown className={cn("size-4 shrink-0 text-text-secondary transition-transform duration-150", !isOpen && "-rotate-90")} aria-hidden="true" />
                    <span className={nameText}>{name}</span>
                  </button>
                ) : (
                  // A level that does not open lines up with the names above it, past their arrow.
                  <span className={cn("flex min-h-7 items-center", depth > 0 && "pl-5")}>
                    <span className={nameText} title={name}>
                      {name}
                    </span>
                  </span>
                )}
              </th>
              <FigureCells row={row} columns={columns} context={context} />
            </tr>
            {isOpen && <TableBranch {...tree} path={own} />}
          </Fragment>
        );
      })}
      {(result.hasNextPage || rows.length === 0) && (
        <tr className="border-t border-border">
          <td colSpan={across} className={cn("py-1.5 pr-2", indent)}>
            {rows.length === 0 ? <span className="text-text-secondary">Sin ventas en este nivel.</span> : <More result={result} shown={rows.length} />}
          </td>
        </tr>
      )}
    </>
  );
}

function FigureCells({ row, columns, context }: { row: Measures; columns: MeasureColumn[]; context: MeasureContext }) {
  return columns.map((column) => {
    const { text, title } = measureCell(column, row, context);
    return (
      <td key={column.key} className={num} title={title}>
        {text}
      </td>
    );
  });
}

const phoneColumns = MEASURES.filter((column) => PHONE_COLUMNS.includes(column.key));

/** The phone's: a card per row with sale, variation and margin, opening the same way. */
export function TrackingList(tree: TrackingTableProps) {
  const total = tree.root.data?.pages[0]?.total ?? null;
  return (
    <div className="rounded-lg border border-border bg-surface text-sm md:hidden">
      {total && (
        <div className={cn("rounded-t-lg bg-canvas-subtle px-3 py-2.5 font-semibold", tree.root.isPlaceholderData && "opacity-60")}>
          Total
          <PhoneFigures row={total} context={tree.context} />
        </div>
      )}
      <ListLevel {...tree} result={tree.root} path={[]} />
    </div>
  );
}

function ListBranch(props: TrackingTableProps & { path: string[] }) {
  return <ListLevel {...props} result={useLevel(props.query, props.path)} />;
}

function ListLevel({ result, ...tree }: TrackingTableProps & { path: string[]; result: LevelResult }) {
  const { query, levelNames, context, open, onToggle, path } = tree;
  const opens = path.length + 1 < query.levels.length;
  if (result.isPending) {
    return (
      <div className="space-y-2 border-t border-border p-3" aria-busy="true">
        <span className="sr-only">Cargando</span>
        {[0, 1].map((item) => (
          <div key={item} className="h-12 animate-pulse rounded-sm bg-canvas-subtle" />
        ))}
      </div>
    );
  }
  if (!result.data) {
    return (
      <div className="border-t border-border p-3">
        <LoadError result={result} />
      </div>
    );
  }
  const rows = rowsOf(result);
  return (
    <ul aria-label={levelNames[path.length]} className={cn(result.isPlaceholderData && "opacity-60")}>
      {rows.map((row) => {
        const own = [...path, row.value];
        const key = pathKey(query.levels, own);
        const isOpen = opens && open.has(key);
        const name = valueName(row.value, row.label);
        return (
          <li key={row.value} className="border-t border-border">
            {opens ? (
              <button
                type="button"
                onClick={() => onToggle(key)}
                aria-expanded={isOpen}
                className="block min-h-11 w-full px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex items-start gap-2 font-medium">
                  <span className="min-w-0 flex-1 break-words">{name}</span>
                  <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-text-secondary transition-transform duration-150", isOpen && "rotate-180")} aria-hidden="true" />
                </span>
                <PhoneFigures row={row} context={context} />
              </button>
            ) : (
              <div className="px-3 py-2.5">
                <span className="block break-words">{name}</span>
                <PhoneFigures row={row} context={context} />
              </div>
            )}
            {isOpen && (
              <div className="ml-3 border-l border-border">
                <ListBranch {...tree} path={own} />
              </div>
            )}
          </li>
        );
      })}
      {rows.length === 0 && <li className="border-t border-border px-3 py-2.5 text-text-secondary">Sin ventas en este nivel.</li>}
      {result.hasNextPage && (
        <li className="border-t border-border p-2">
          <More result={result} shown={rows.length} />
        </li>
      )}
    </ul>
  );
}

function PhoneFigures({ row, context }: { row: Measures; context: MeasureContext }) {
  return (
    <span className="mt-1 grid grid-cols-[1.6fr_1fr_1fr] gap-2 font-normal">
      {phoneColumns.map((column) => (
        <span key={column.key} className="min-w-0">
          <span className="block text-xs text-text-secondary">{column.header}</span>
          <span className="block text-[13px] tabular-nums">{measureCell(column, row, context).text}</span>
        </span>
      ))}
    </span>
  );
}

function More({ result, shown }: { result: LevelResult; shown: number }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button variant="outline" size="sm" onClick={() => result.fetchNextPage()} disabled={result.isFetchingNextPage || result.isPlaceholderData} className="max-md:h-11">
        {result.isFetchingNextPage && <Loader2 className="animate-spin" aria-hidden="true" />}
        {result.isFetchingNextPage ? "Cargando" : "Ver más"}
      </Button>
      {result.isFetchNextPageError ? (
        <span role="alert" className="text-danger">
          {errorMessage(result.error)}
        </span>
      ) : (
        <span className="text-xs text-text-secondary">Se ven las primeras {shown} filas.</span>
      )}
    </span>
  );
}

function LoadError({ result }: { result: LevelResult }) {
  return (
    <p role="alert" className="text-danger">
      {errorMessage(result.error)}{" "}
      <button type="button" className="underline max-md:min-h-11" onClick={() => result.refetch()}>
        Reintentar
      </button>
    </p>
  );
}
