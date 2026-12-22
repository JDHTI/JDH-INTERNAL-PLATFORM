"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronsDownUp, ChevronsUpDown, CloudOff, FileX2, RefreshCw, Search, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { DateRangePicker, type IsoDateRange } from "@/shared/components/ui/date-range-picker";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Input } from "@/shared/components/ui/input";
import { MultiSelect } from "@/shared/components/ui/multi-select";
import { Switch } from "@/shared/components/ui/switch";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { useStoredPreference } from "@/shared/hooks/use-stored-preference";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";
import SupportDetail from "@/features/supports/components/support-detail";

import {
  useBatch,
  useBatchOrders,
  useCanManageValidations,
  useRevalidateBatch,
  useValidatorCatalogs,
} from "../hooks/use-order-validator";
import { formatDateTime, parseThresholdPoints } from "../lib/format";
import { parseLineSort, type LineSort } from "../lib/line-sort";
import type { OrderSort, TeamCount, ThresholdScope, ValidationBatch, ValidationStatus } from "../types/order-validator.types";
import ApprovalDialog, { type ApprovalAction } from "./approval-dialog";
import DeleteBatchDialog from "./delete-batch-dialog";
import { OrdersList, OrdersTable } from "./orders-table";
import RulesLink from "./rules-link";
import { StatusBadge } from "./status-badges";
import ThresholdControl from "./threshold-control";

const PAGE_SIZE = 25;
const ALL = "";
const numberFormat = new Intl.NumberFormat("es-CO");

const STATUS_ORDER: ValidationStatus[] = ["listo_para_liberar", "pendiente_validacion", "liberado"];

const SORT_KEY = "order-validation:sort";
const DEFAULT_SORT: OrderSort = "attention";
/**
 * On a phone, where the cards have no column headers to sort from. On a wider screen the order
 * and the margin sort from their own headers (decided 2026-11-23), and the bar above keeps only
 * the filters.
 */
const SORT_OPTIONS: { value: OrderSort; label: string }[] = [
  { value: "attention", label: "Ordenar: requieren atención primero" },
  { value: "document_asc", label: "Ordenar: consecutivo, menor a mayor" },
  { value: "document_desc", label: "Ordenar: consecutivo, mayor a menor" },
  { value: "margin_asc", label: "Ordenar: margen, menor a mayor" },
  { value: "margin_desc", label: "Ordenar: margen, mayor a menor" },
];
/** Anything stored that is not one of the sorts offered falls back to the default. */
const parseSort = (stored: unknown): OrderSort | null =>
  SORT_OPTIONS.some((option) => option.value === stored) ? (stored as OrderSort) : null;

const selectionText = (count: number) => (count === 1 ? "1 pedido seleccionado" : `${numberFormat.format(count)} pedidos seleccionados`);

const ONLY_PENDING_KEY = "order-validation:only-pending-lines";
const parseFlag = (stored: unknown): boolean | null => (typeof stored === "boolean" ? stored : null);

const LINE_SORT_KEY = "order-validation:line-sort";
const DEFAULT_LINE_SORT: LineSort = "default";

/** One uploaded file: its totals, the filters, and every order with its lines. */
export default function BatchView({ batchId, basePath }: { batchId: string; basePath: string }) {
  const batch = useBatch(batchId);
  const catalogs = useValidatorCatalogs().data;
  const canManage = useCanManageValidations();
  const revalidate = useRevalidateBatch();

  // Kept in this browser for every file: whoever reads by order number keeps reading that way.
  const [sort, setSort] = useStoredPreference(SORT_KEY, DEFAULT_SORT, parseSort);
  // Also kept in this browser. Only the detail of each order changes: the counts and chips do not.
  const [onlyPending, setOnlyPending] = useStoredPreference(ONLY_PENDING_KEY, false, parseFlag);
  // Sorted here, not by the API: every order comes with all its lines.
  const [lineSort, setLineSort] = useStoredPreference(LINE_SORT_KEY, DEFAULT_LINE_SORT, parseLineSort);
  const [status, setStatus] = useState<ValidationStatus | typeof ALL>(ALL);
  const [text, setText] = useState("");
  const [operationCenter, setOperationCenter] = useState(ALL);
  const [salesperson, setSalesperson] = useState(ALL);
  const [teams, setTeams] = useState<string[]>([]);
  // Order dates, inclusive (API #147); bounded by the file's first and last order.
  const [dates, setDates] = useState<IsoDateRange>({});
  const [thresholdText, setThresholdText] = useState("");
  // Where the threshold acts, picked and not saved yet; null is the file's own.
  const [scopeChoice, setScopeChoice] = useState<ThresholdScope | null>(null);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [supportId, setSupportId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<ApprovalAction | null>(null);
  const router = useRouter();
  const q = useDebouncedValue(text.trim());

  useBreadcrumbLabel(`${basePath}/${batchId}`, batch.data?.file_name);

  // A threshold typed but not yet saved is tried on the list: the API answers with the
  // statuses, counts and margins the file would have. Nothing is saved until "Aplicar".
  const typedThreshold = useDebouncedValue(thresholdText);
  const parsedThreshold = canManage ? parseThresholdPoints(typedThreshold) : null;
  const savedThreshold = batch.data ? Number(batch.data.margin_threshold_points) : null;
  const typedPreview =
    parsedThreshold !== null && parsedThreshold !== "invalid" && Number(parsedThreshold) !== savedThreshold
      ? parsedThreshold
      : "";
  // The scope is tried the same way (API #207); trying it alone sends the saved points along.
  const scopePreview = canManage && scopeChoice !== null ? scopeChoice : "";
  const thresholdPreview = typedPreview || (scopePreview && savedThreshold !== null ? String(savedThreshold) : "");

  // The file's teams come with every page, whatever the filters (API #213), so they are read back
  // from the last answer. None ticked, or all of them, sends no team: it is the whole file.
  const [fileTeams, setFileTeams] = useState<TeamCount[]>([]);
  const sentTeams = teams.length === 0 || (fileTeams.length > 0 && teams.length >= fileTeams.length) ? [] : teams;

  // The rows come in the server's order (the pages are the server's too) and are never re-sorted here.
  const orders = useBatchOrders({
    batchId,
    sort,
    status,
    thresholdPreview,
    scopePreview,
    q,
    operationCenter,
    salesperson,
    teams: sentTeams,
    dateFrom: dates.from ?? "",
    dateTo: dates.to ?? "",
    page,
    size: PAGE_SIZE,
  });
  const result = orders.data;
  const rows = useMemo(() => result?.items ?? [], [result]);
  // The API lists every C.O. of the file whatever the filters, so the options never shrink.
  const centers = result?.operation_centers ?? [];
  const centerOptions = [
    { value: ALL, label: "Todos los C.O." },
    ...centers.map((center) => ({
      value: center.code,
      label: `C.O. ${center.code} · ${numberFormat.format(center.order_count)} ${center.order_count === 1 ? "pedido" : "pedidos"}`,
    })),
  ];
  // Kept for the next request, which needs to know whether every team is ticked.
  const latestTeams = result?.teams;
  if (latestTeams && latestTeams !== fileTeams) setFileTeams(latestTeams);
  const teamNames = fileTeams.map((team) => team.name);
  const teamCounts = new Map(fileTeams.map((team) => [team.name, team.order_count]));
  // Likewise every salesperson of the file; a file can bring dozens, so the list takes a search box.
  const salespeople = result?.salespeople ?? [];
  const salespersonOptions = [
    { value: ALL, label: "Todos los vendedores" },
    ...salespeople.map((person) => ({
      value: person.name,
      label: `${person.name} (${numberFormat.format(person.order_count)})`,
    })),
  ];

  // Every order not yet released can be ticked, pending or ready, and is marked
  // as released. The selection is read back from the rows on screen, so an order
  // released meanwhile drops out of it.
  const selectableOrders = rows.filter((order) => order.status !== "liberado");
  const selectedDocuments = selectableOrders.filter((order) => selected.has(order.document)).map((order) => order.document);
  const allSelected = selectableOrders.length > 0 && selectedDocuments.length === selectableOrders.length;

  const statusLabel = (value: ValidationStatus) =>
    catalogs?.statuses.find((entry) => entry.value === value)?.label ?? value;

  const filtered =
    status !== ALL ||
    q !== "" ||
    operationCenter !== ALL ||
    salesperson !== ALL ||
    teams.length > 0 ||
    Boolean(dates.from || dates.to);
  // The file's first and last order dates, whatever the filters; older API builds send none.
  const firstDate = result?.first_date ?? undefined;
  const lastDate = result?.last_date ?? undefined;
  // Files validated before API #147 carry no inventory until they are revalidated. `null` (not
  // absent) is how the API says so; against an older API the fields are absent and nothing shows.
  const pageLines = rows.flatMap((order) => order.lines);
  const withoutInventory = pageLines.length > 0 && pageLines.every((line) => line.inventory_date === null);

  // Any change to what is listed starts over on page 1 with nothing ticked, so
  // an approval never reaches an order that is no longer in view.
  const reset = (apply: () => void) => {
    apply();
    setPage(1);
    setSelected(new Set());
  };

  const goToPage = (next: number) => {
    setPage(next);
    setSelected(new Set());
  };

  const toggleSelected = (document: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(document)) next.add(document);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(selectableOrders.map((order) => order.document)));

  const chooseStatus = (next: ValidationStatus | typeof ALL) => reset(() => setStatus(next));
  // A new order starts on page 1 with nothing ticked, like a filter.
  const chooseSort = (next: OrderSort) => reset(() => setSort(next));

  const clearFilters = () => {
    setStatus(ALL);
    setText("");
    setOperationCenter(ALL);
    setSalesperson(ALL);
    setTeams([]);
    setDates({});
    setPage(1);
    setSelected(new Set());
  };

  const toggle = (document: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(document)) next.add(document);
      return next;
    });

  const expandAll = () => setExpanded(new Set(rows.map((order) => order.document)));
  const collapseAll = () => setExpanded(new Set());

  // Without a threshold the API keeps the saved one, and the manual approvals either way.
  const runRevalidate = () =>
    revalidate.mutate(
      { id: batchId },
      {
        onSuccess: (updated) =>
          toast.success(
            `Archivo revalidado: ${numberFormat.format(updated.ready_order_count)} de ${numberFormat.format(updated.order_count)} pedidos listos.`
          ),
        onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
      }
    );

  if (batch.isPending) {
    return <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando archivo" />;
  }
  if (batch.isError) {
    return <LoadError error={batch.error} backHref={basePath} onRetry={() => batch.refetch()} />;
  }

  const counts = result?.counts;
  const total = counts ? Object.values(counts).reduce((sum, value) => sum + (value ?? 0), 0) : null;

  return (
    <div className="space-y-4">
      <Header batch={batch.data} basePath={basePath}>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => setDeleting(true)}>
              <Trash2 aria-hidden="true" /> Eliminar archivo
            </Button>
            <Button variant="outline" onClick={runRevalidate} disabled={revalidate.isPending}>
              <RefreshCw className={cn(revalidate.isPending && "animate-spin")} aria-hidden="true" />
              {revalidate.isPending ? "Revalidando…" : "Revalidar"}
            </Button>
          </div>
        )}
      </Header>
      <DeleteBatchDialog
        batch={deleting ? batch.data : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => router.push(basePath)}
      />

      <dl className="grid gap-3 md:grid-cols-2">
        <Totals
          title="Pedidos"
          ready={batch.data.ready_order_count}
          pending={batch.data.pending_order_count}
          released={batch.data.released_order_count ?? 0}
          total={batch.data.order_count}
          statusLabel={statusLabel}
        />
        <Totals
          title="Líneas"
          ready={batch.data.ready_line_count}
          pending={batch.data.pending_line_count}
          total={batch.data.line_count}
          statusLabel={statusLabel}
        />
      </dl>

      {/* The search bar holds the search and the margin threshold, on one row; narrow screens wrap the threshold below. */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
        <div className="relative w-full lg:max-w-xl lg:min-w-72 lg:flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={text}
            onChange={(event) => reset(() => setText(event.target.value))}
            placeholder="Buscar por pedido, cliente, NIT, SKU o vendedor"
            aria-label="Buscar pedidos del archivo"
            className="pl-9"
          />
        </div>
        {/* Shown whenever the file carries a C.O.: with a single one it still says which. */}
        {(centers.length > 0 || operationCenter !== ALL) && (
          <Dropdown
            aria-label="Filtrar por C.O. factura"
            options={centerOptions}
            value={operationCenter}
            onValueChange={(next) => reset(() => setOperationCenter(next))}
            className="w-full lg:w-60"
          />
        )}
        {(salespeople.length > 0 || salesperson !== ALL) && (
          <Dropdown
            aria-label="Filtrar por vendedor"
            options={salespersonOptions}
            value={salesperson}
            onValueChange={(next) => reset(() => setSalesperson(next))}
            className="w-full lg:w-72"
            searchable
            searchPlaceholder="Buscar vendedor"
            emptyMessage="Ningún vendedor coincide."
          />
        )}
        {/* Only when the DWH named the teams; the API answers 503 to a team filter without it. */}
        {(teamNames.length > 0 || teams.length > 0) && (
          <MultiSelect
            label="Equipos"
            allLabel="Todos los equipos"
            allWord="todos"
            options={teamNames}
            counts={teamCounts}
            value={teams}
            onValueChange={(next) => reset(() => setTeams(next))}
            selectAll
            className="w-full lg:w-60"
          />
        )}
        {(firstDate || dates.from || dates.to) && (
          <div className="w-full lg:w-64">
            <DateRangePicker
              label="Fecha del pedido"
              placeholder="Todas las fechas"
              value={dates}
              min={firstDate}
              max={lastDate}
              onChange={(next) => reset(() => setDates(next))}
            />
          </div>
        )}
        {/* Phones only: from md up the table's headers sort. */}
        <Dropdown
          aria-label="Orden de los pedidos"
          options={SORT_OPTIONS}
          value={sort}
          onValueChange={(next) => chooseSort(parseSort(next) ?? DEFAULT_SORT)}
          className="w-full md:hidden"
        />
        <ThresholdControl
          batch={batch.data}
          canManage={canManage}
          value={thresholdText}
          onChange={setThresholdText}
          scope={scopeChoice}
          onScopeChange={setScopeChoice}
          previewing={thresholdPreview !== ""}
        />
        {filtered && (
          <Button variant="ghost" onClick={clearFilters}>
            Limpiar filtros
          </Button>
        )}
      </div>

      <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
          <StatusChip active={status === ALL} onClick={() => chooseStatus(ALL)} count={total}>
            Todos
          </StatusChip>
          {STATUS_ORDER.map((value) => (
            <StatusChip key={value} active={status === value} onClick={() => chooseStatus(value)} count={counts?.[value] ?? null}>
              {statusLabel(value)}
            </StatusChip>
          ))}
        </div>
        <label
          className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm max-md:min-h-11"
          title="En el detalle de cada pedido oculta las líneas que pasan la validación"
        >
          <Switch checked={onlyPending} onCheckedChange={setOnlyPending} />
          Solo líneas por validar
        </label>
      </div>
      {/* Stays mounted so a screen reader hears the count as it changes; the bar below is only there while something is ticked. */}
      {canManage && (
        <p className="sr-only" aria-live="polite">
          {selectedDocuments.length === 0 ? "" : selectionText(selectedDocuments.length)}
        </p>
      )}

      {orders.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando pedidos" />
      ) : orders.isError && !result ? (
        <LoadError error={orders.error} backHref={basePath} onRetry={() => orders.refetch()} />
      ) : rows.length === 0 ? (
        filtered ? (
          <StatePanel
            icon={FileX2}
            title="Ningún pedido coincide con los filtros"
            action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>}
          >
            Prueba con otro texto, otro C.O., otras fechas o quita el estado.
          </StatePanel>
        ) : (
          <StatePanel icon={FileX2} title="Este archivo no tiene pedidos">
            El reporte se leyó sin encontrar pedidos retenidos.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", orders.isPlaceholderData && "opacity-60")}>
          {withoutInventory && (
            <p role="note" className="text-[13px] text-text-secondary">
              Revalida el archivo para ver el costo promedio y las existencias por bodega.
            </p>
          )}
          <OrdersList
            rows={rows}
            expanded={expanded}
            canManage={canManage}
            selected={selected}
            onToggle={toggle}
            onSelect={toggleSelected}
            onRevoke={(document) => setAction({ kind: "revoke", document })}
            onOpenSupport={setSupportId}
            onlyPending={onlyPending}
            lineSort={lineSort}
            onLineSort={setLineSort}
          />
          <OrdersTable
            rows={rows}
            expanded={expanded}
            canManage={canManage}
            selected={selected}
            allSelected={allSelected}
            someSelected={selectedDocuments.length > 0}
            hasSelectable={selectableOrders.length > 0}
            onToggle={toggle}
            onSelect={toggleSelected}
            onSelectAll={toggleAll}
            sort={sort}
            onSort={chooseSort}
            onRevoke={(document) => setAction({ kind: "revoke", document })}
            onOpenSupport={setSupportId}
            onlyPending={onlyPending}
            lineSort={lineSort}
            onLineSort={setLineSort}
          />
          {/*
            Pinned to the bottom so «Marcar como liberados» stays in reach while orders are ticked down
            the page. The negative bottom undoes the workspace <main>'s p-4 / md:p-6, where sticky stops.
          */}
          {canManage && selectedDocuments.length > 0 && (
            <div className="sticky -bottom-4 z-20 flex flex-wrap items-center justify-end gap-3 rounded-t-lg border border-border bg-surface px-3 py-2 shadow-md md:-bottom-6">
              <span className="mr-auto text-sm tabular-nums text-text-secondary">{selectionText(selectedDocuments.length)}</span>
              {/* Selecting every order of the page also offers to open or close all of them. */}
              {allSelected && (
                <>
                  <Button variant="outline" onClick={expandAll}>
                    <ChevronsUpDown aria-hidden="true" /> Desplegar todo
                  </Button>
                  <Button variant="outline" onClick={collapseAll}>
                    <ChevronsDownUp aria-hidden="true" /> Colapsar todo
                  </Button>
                </>
              )}
              <Button onClick={() => setAction({ kind: "approve", documents: selectedDocuments })}>
                <UserCheck aria-hidden="true" /> Marcar como liberados
              </Button>
            </div>
          )}

          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">
                {numberFormat.format(result.total)} {result.total === 1 ? "pedido" : "pedidos"}
              </span>
              <Pager page={result.page} size={result.size} total={result.total} count={rows.length} onPageChange={goToPage} />
            </div>
          )}
          {orders.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(orders.error)}
            </p>
          )}
        </div>
      )}

      <SupportDetail id={supportId} onClose={() => setSupportId(null)} />
      <ApprovalDialog
        batchId={batchId}
        action={action}
        onClose={() => setAction(null)}
        onApproved={() => setSelected(new Set())}
      />
    </div>
  );
}

function Header({
  batch,
  basePath,
  children,
}: {
  batch: ValidationBatch;
  basePath: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Link
          href={basePath}
          className="inline-flex min-h-8 items-center gap-1 rounded-sm text-sm text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Todos los archivos
        </Link>
        <RulesLink basePath={basePath} />
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80 space-y-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{batch.file_name}</h1>
          <p className="text-sm text-text-secondary">
            Subido por {batch.uploaded_by} el {formatDateTime(batch.uploaded_at)}
            {" · "}
            {batch.validated_at
              ? `Última validación el ${formatDateTime(batch.validated_at)}${batch.validated_by ? ` por ${batch.validated_by}` : ""}`
              : "Aún sin validar"}
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}

function Totals({
  title,
  ready,
  pending,
  released,
  total,
  statusLabel,
}: {
  title: string;
  ready: number;
  pending: number;
  /** Only orders are released by a person; lines are not. */
  released?: number;
  total: number;
  statusLabel: (status: ValidationStatus) => string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface p-4">
      <dt className="text-sm font-semibold">
        {title} <span className="font-normal tabular-nums text-text-secondary">({numberFormat.format(total)} en el archivo)</span>
      </dt>
      <dd className={cn("mt-2 grid gap-3 sm:grid-cols-2 sm:gap-4", released !== undefined && "2xl:grid-cols-3")}>
        <Amount status="listo_para_liberar" value={ready} label={statusLabel("listo_para_liberar")} />
        <Amount status="pendiente_validacion" value={pending} label={statusLabel("pendiente_validacion")} />
        {released !== undefined && <Amount status="liberado" value={released} label={statusLabel("liberado")} />}
      </dd>
    </div>
  );
}

function Amount({ status, value, label }: { status: ValidationStatus; value: number; label: string }) {
  return (
    <div className="space-y-1">
      <StatusBadge status={status} label={label} />
      <p className="text-2xl font-semibold tabular-nums">{numberFormat.format(value)}</p>
    </div>
  );
}

function StatusChip({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count: number | null;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-8 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors duration-150 max-md:min-h-11",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active
          ? "border-primary bg-primary text-text-on-primary"
          : "border-border-control hover:bg-canvas-subtle"
      )}
    >
      {children}
      {count !== null && <span className="tabular-nums opacity-80">{numberFormat.format(count)}</span>}
    </button>
  );
}

function LoadError({ error, backHref, onRetry }: { error: Error; backHref: string; onRetry: () => void }) {
  const status = error instanceof ApiError ? error.status : null;
  const title =
    status === 404
      ? "No encontramos este archivo"
      : status === 429
        ? "Demasiadas consultas seguidas"
        : "No se pudo cargar el archivo";
  const description =
    status === 404
      ? "Puede que se haya retirado o que el enlace esté incompleto."
      : status === 429
        ? "Espera unos segundos y vuelve a intentarlo."
        : errorMessage(error);
  return (
    <StatePanel
      icon={CloudOff}
      tone="danger"
      title={title}
      action={
        status === 404 ? (
          <Link
            href={backHref}
            className="inline-flex h-9 items-center rounded-md border border-border-control px-3 text-sm font-medium hover:bg-canvas-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Ver todos los archivos
          </Link>
        ) : (
          <Button variant="outline" onClick={onRetry}>
            <RefreshCw aria-hidden="true" /> Reintentar
          </Button>
        )
      }
    >
      {description}
    </StatePanel>
  );
}
