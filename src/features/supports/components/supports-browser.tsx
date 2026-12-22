"use client";

import { useId, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CalendarClock, CalendarX2, CloudOff, Download, FileX2, LoaderCircle, Paperclip, RefreshCw, Trash2, UserX, X } from "lucide-react";

import Pager from "@/shared/components/pager";
import { InfoPopover } from "@/shared/components/ui/info-popover";
import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { Alert, type AlertSeverity } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import type { AutocompleteOption } from "@/shared/components/ui/autocomplete";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { useStoredPreference } from "@/shared/hooks/use-stored-preference";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import {
  useCalcMethodLabel,
  useCanManage,
  useFilterFields,
  useKindLabel,
  useReplacementAlerts,
  useSupportCatalogs,
  useSupportPermissions,
  useSupportSearch,
  useSupportSummary,
} from "../hooks/use-supports";
import { NO_OTHER_FILTERS, parseOtherFilters, searchConditions, usableFilters, type OtherFilters } from "../lib/filter-conditions";
import { PRICE_LABELS, STATE_LABELS, supportValueText } from "../lib/format";
import { downloadFilteredSupports } from "../services/supports.service";
import type {
  FilterCondition,
  RetireResult,
  SupplierSupport,
  SupportSearchBody,
  SupportSearchFilters,
  SupportStateFilter,
} from "../types/support.types";
import { WITHOUT_CUSTOMER } from "../types/support.types";
import BusinessGroupPicker from "./business-group-picker";
import { OtherFiltersButton, OtherFiltersChips } from "./other-filters";
import ReplacementAlerts from "./replacement-alerts";
import RetireDialog from "./retire-dialog";
import DeleteSupportsDialog from "./delete-supports-dialog";
import { COLUMNS, groupWideName, PriceValue, SortHeader, td, th, type Column, type SortDirection } from "./supports-columns";
import BasePicker, { CUSTOMER_PICKER, PRODUCT_PICKER, SUPPLIER_PICKER } from "@/shared/components/pickers/base-picker";
import BranchSelect, { useCustomerMasterBranches } from "@/shared/components/pickers/branch-select";
import BulkAttachDialog, { type ExistingDocument } from "./bulk-attach-dialog";
import SupportEditDialog from "./support-edit-dialog";
import { DoublesBadge } from "./support-doubles";
import { SupportActions, SupportVoidDialog } from "./support-actions";
import { AttachmentBadge, ExpiringMark, FlagBadges, ScopeBadges, StateBadge } from "./support-badges";
import SupportDetail from "./support-detail";
import SupportKpis from "./support-kpis";

const PAGE_SIZE = 50;
const ALL = "";

/**
 * `nit` is the general one: customer_nits, the NIT's supports for the whole NIT, for its branches
 * and its business group's. The specific ones bring only their own: `grupo`, business_groups;
 * `nit_sucursal`, customer_branches, one branch's (decided 2026-11-25).
 */
type CustomerScope = "nit" | "grupo" | "nit_sucursal";

const CUSTOMER_SCOPE_OPTIONS: { value: CustomerScope; label: string }[] = [
  { value: "nit", label: "NIT" },
  { value: "grupo", label: "Grupo empresarial" },
  { value: "nit_sucursal", label: "NIT-sucursal" },
];

/**
 * «Alcance» (API #226): to whom and to what the supports are assigned. «Sin cliente» is the four
 * customer scopes without a NIT or group; «Globales» adds the ones without a reference.
 */
const SCOPE_FILTERS: { value: string; label: string; filter: Pick<SupportSearchBody, "customer_scopes" | "product_scopes" | "is_global"> }[] = [
  { value: "sin_cliente", label: "Sin cliente", filter: { customer_scopes: [...WITHOUT_CUSTOMER] } },
  { value: "global", label: "Globales: sin cliente o sin referencia", filter: { is_global: true } },
  { value: "regional", label: "Por regional", filter: { customer_scopes: ["regional"] } },
  { value: "canal", label: "Por canal", filter: { customer_scopes: ["canal"] } },
  { value: "unidad_negocio", label: "Por unidad de negocio", filter: { customer_scopes: ["unidad_negocio"] } },
  { value: "grupo", label: "Por grupo empresarial", filter: { customer_scopes: ["grupo"] } },
  { value: "cliente", label: "Por cliente (NIT)", filter: { customer_scopes: ["cliente"] } },
  { value: "sucursal", label: "Por sucursal", filter: { customer_scopes: ["sucursal"] } },
  { value: "portafolio", label: "Todo el portafolio", filter: { product_scopes: ["portafolio"] } },
];

const numberFormat = new Intl.NumberFormat("es-CO");

/** The list opens on the newest supports. */
const DEFAULT_SORT = ["-valid_from"];

/** The class of the temporary discounts, which have a view of their own. */
export const TEMPORARY_KIND = "actividad_temporal";

/**
 * Which supports a view lists: the general master every class but the temporary activities,
 * which go in their own view (decided 2026-11-20). Same rules in both: what BI and Comercial see.
 */
export type SupportsView = "general" | "temporales";

/** «Otros filtros» stay in this browser, apart for each view: they list different supports. */
const OTHER_FILTERS_KEYS: Record<SupportsView, string> = {
  general: "supports:other-filters",
  temporales: "supports:other-filters:temporales",
};

/**
 * Master of supplier supports. Filtering, sorting and paging all happen in
 * the API (the table holds tens of thousands of rows); this view builds the
 * query and shows what comes back. Managers can also enable, edit and void
 * from the row menu; the API decides who may, and a 403 hides the column.
 * The filters over any field live in a dialog, «Otros filtros» (2026-12-22),
 * so the bar keeps only the usual ones.
 */
export default function SupportsBrowser({ view = "general" }: { view?: SupportsView }) {
  const fieldsQuery = useFilterFields();
  const catalogsQuery = useSupportCatalogs();
  const fields = useMemo(() => fieldsQuery.data ?? [], [fieldsQuery.data]);
  const catalogs = catalogsQuery.data;

  const [customer, setCustomer] = useState<AutocompleteOption | null>(null);
  // How the customer filter reads (API #124): a NIT, a whole business group, or one branch of a NIT.
  const [customerScope, setCustomerScope] = useState<CustomerScope>("nit");
  const [group, setGroup] = useState<string | null>(null);
  const [branch, setBranch] = useState("");
  const branches = useCustomerMasterBranches(customerScope === "nit_sucursal" ? (customer?.value ?? null) : null);
  const scopeId = useId();
  const [supplier, setSupplier] = useState<AutocompleteOption | null>(null);
  const [product, setProduct] = useState<AutocompleteOption | null>(null);
  const [storedFilters, setStoredFilters] = useStoredPreference<OtherFilters>(OTHER_FILTERS_KEYS[view], NO_OTHER_FILTERS, parseOtherFilters);
  // Only what the API's catalog still admits: the list, the chips and the mass actions all read this.
  const otherFilters = useMemo(() => usableFilters(storedFilters, fields), [storedFilters, fields]);
  // The stored ones cannot be read before the catalog: the first search waits for it, or it would list more.
  const filtersReady = storedFilters.conditions.length === 0 || !fieldsQuery.isPending;
  const [state, setState] = useState<string>(ALL);
  const [kind, setKind] = useState<string>(ALL);
  const [scope, setScope] = useState<string>(ALL);
  const [needsReview, setNeedsReview] = useState(false);
  const [hasIssues, setHasIssues] = useState(false);
  const [hasConflicts, setHasConflicts] = useState(false);
  const [hasDoubles, setHasDoubles] = useState(false);
  const [withoutAttachments, setWithoutAttachments] = useState(false);
  // Ticked rows, kept across pages and filters until attached or cleared.
  const [selected, setSelected] = useState<string[]>([]);
  // The version each ticked row had when ticked: a mass void or expiry sends it, so a row changed meanwhile is a 409.
  const [selectedVersions, setSelectedVersions] = useState<Record<string, number>>({});
  const [retireOpen, setRetireOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const permissions = useSupportPermissions();
  // Whoever does not manage only reads: margins are asked as internal supports, from the quoter
  // or from «Excepciones de margen», not by ticking rows here.
  const readOnly = permissions.data?.can_manage !== true;
  const [composeId, setComposeId] = useState<string | null>(null);
  const [bulkAttach, setBulkAttach] = useState<{ document: ExistingDocument | null } | null>(null);
  const [sort, setSort] = useState<string[]>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [voidId, setVoidId] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const canWrite = useCanManage() && !denied && !readOnly;
  const canSelect = canWrite;
  // Deleting for good is BI's leader's and the superadmins' (`can_delete`); the API checks it again.
  const canDelete = canWrite && permissions.data?.can_delete === true;
  const alerts = useReplacementAlerts(canWrite);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [notice, setNotice] = useState<{ severity: AlertSeverity; message: string } | null>(null);
  // Every page of what the list finds, in the bulk-load template; can take a while with thousands.
  const exportFiltered = useMutation({ mutationFn: downloadFilteredSupports });

  const sortable = new Set(fields.filter((field) => field.sortable).map((field) => field.field));

  const body = useMemo<SupportSearchBody>(() => {
    // The quick dropdowns only filter on fields the catalog really offers.
    const has = (name: string) => fields.some((field) => field.field === name);
    const quick: FilterCondition[] = [];
    // The view's own class first: the temporary activities, or every class but them.
    if (has("kind")) {
      if (view === "temporales") quick.push({ field: "kind", op: "eq", value: TEMPORARY_KIND });
      else if (kind !== ALL) quick.push({ field: "kind", op: "eq", value: kind });
      else quick.push({ field: "kind", op: "neq", value: TEMPORARY_KIND });
    }
    return {
      match: "all",
      conditions: searchConditions(quick, otherFilters, fields),
      // NIT-sucursal before its branch is chosen reads as the NIT.
      customer_nits: customerScope !== "grupo" && customer && !(customerScope === "nit_sucursal" && branch) ? [customer.value] : undefined,
      customer_branches: customerScope === "nit_sucursal" && customer && branch ? [{ nit: customer.value, branch_id: branch }] : undefined,
      business_groups: customerScope === "grupo" && group ? [group] : undefined,
      supplier_codes: supplier ? [supplier.value] : undefined,
      product_skus: product ? [product.value] : undefined,
      // No state hides voided supports; "anulado" is the only way to list them.
      state: state === ALL ? undefined : (state as SupportStateFilter),
      needs_review: needsReview || undefined,
      has_issues: hasIssues || undefined,
      has_conflicts: hasConflicts || undefined,
      has_doubles: hasDoubles || undefined,
      has_attachments: withoutAttachments ? false : undefined,
      ...SCOPE_FILTERS.find((option) => option.value === scope)?.filter,
      sort,
      page,
      size: PAGE_SIZE,
    };
  }, [otherFilters, customer, customerScope, group, branch, supplier, product, state, kind, scope, view, needsReview, hasIssues, hasConflicts, hasDoubles, withoutAttachments, sort, page, fields]);

  const search = useSupportSearch(body, filtersReady);
  // The KPIs and «Por vencer» belong to the general master, the tactical supports (decided 2026-11-20).
  const summary = useSupportSummary(body, view === "general" && filtersReady);
  const result = search.data;
  // What is on screen answers to the filters on screen: while they change, the rows are still the previous ones.
  const listed = search.isSuccess && !search.isPlaceholderData;
  const items = useMemo(() => result?.items ?? [], [result]);

  // The dialogs follow the live row, so a refetch after a 409 hands them the new version.
  const editing = items.find((item) => item.id === editId) ?? null;
  const voiding = items.find((item) => item.id === voidId) ?? null;

  const methodLabel = useCalcMethodLabel();
  const kindLabel = useKindLabel();
  // The cost sub-column is BI's only.
  const columns = COLUMNS.filter((column) => !column.costOnly || !readOnly);
  const grouped = columns.some((column) => column.group);
  // The group header row: a cell per column outside a group (spanning both rows), one per group run.
  const groupHeads = columns.reduce<{ column: Column; span: number }[]>((runs, column) => {
    const last = runs[runs.length - 1];
    if (column.group && last?.column.group?.key === column.group.key) last.span += 1;
    else runs.push({ column, span: 1 });
    return runs;
  }, []);

  const filtered =
    otherFilters.conditions.length > 0 ||
    (customerScope !== "grupo" && customer !== null) ||
    (customerScope === "grupo" && group !== null) ||
    supplier !== null ||
    product !== null ||
    state !== ALL ||
    kind !== ALL ||
    scope !== ALL ||
    needsReview ||
    hasIssues ||
    hasConflicts ||
    hasDoubles ||
    withoutAttachments;

  // The collective upload reuses the list's filters; with none it would reach every support.
  const attachFilters: SupportSearchFilters | null = filtered && listed ? searchFiltersOf(body) : null;
  // A mass void or expiry by filter reaches exactly what the list shows.
  const retireFilter = filtered && listed ? { body: retireFiltersOf(body), total: result?.total ?? 0 } : null;

  const selectionIds = selected;
  const pageIds = items.map(item => item.id);
  const pageSelected = pageIds.length > 0 && pageIds.every(itemId => selectionIds.includes(itemId));
  const rememberVersions = (records: SupplierSupport[]) =>
    setSelectedVersions((current) => ({ ...current, ...Object.fromEntries(records.map((record) => [record.id, record.version])) }));
  const toggleSelected = (itemId: string) => {
    const record = items.find((item) => item.id === itemId);
    if (record) rememberVersions([record]);
    setSelected(current => current.includes(itemId) ? current.filter(x => x !== itemId) : [...current, itemId]);
  };
  const togglePage = () => {
    if (!pageSelected) rememberVersions(items);
    setSelected(current => pageSelected ? current.filter(x => !pageIds.includes(x)) : [...new Set([...current, ...pageIds])]);
  };

  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };

  const clearFilters = () => {
    setCustomer(null);
    setGroup(null);
    setBranch("");
    setCustomerScope("nit");
    setSupplier(null);
    setProduct(null);
    setStoredFilters(NO_OTHER_FILTERS);
    setState(ALL);
    setKind(ALL);
    setScope(ALL);
    setNeedsReview(false);
    setHasIssues(false);
    setHasConflicts(false);
    setHasDoubles(false);
    setWithoutAttachments(false);
    setPage(1);
  };

  const changeSort = (field: string | null, direction: SortDirection = "asc") => {
    setSort(field === null ? DEFAULT_SORT : [direction === "desc" ? `-${field}` : field]);
    setPage(1);
  };

  // Only the classes a support can be loaded with today (the bulk load's three); the temporary
  // activities have their own view, so the general one offers the other two.
  const kindOptions = [
    { value: ALL, label: "Todas las clases" },
    ...(catalogs?.active_kinds ?? [])
      .filter((code) => code !== TEMPORARY_KIND)
      .map((code) => ({ value: code, label: kindLabel(code) })),
  ];
  const stateOptions = [
    { value: ALL, label: "Todos los estados" },
    ...Object.entries(STATE_LABELS).flatMap(([value, label]) =>
      // «Por vencer» right after «Vigente», of which it is a part.
      value === "vigente" && view === "general" ? [{ value, label }, { value: "por_vencer", label: "Por vencer" }] : [{ value, label }]
    ),
  ];

  const onForbidden = () => {
    setDenied(true);
    setNotice({ severity: "danger", message: "Tu usuario puede consultar los apoyos, pero no modificarlos." });
  };

  const actions = (support: SupplierSupport) => (
    <SupportActions
      support={support}
      onEdit={() => setEditId(support.id)}
      onAttach={() => {
        setOpenId(support.id);
        setComposeId(support.id);
      }}
      onVoid={() => setVoidId(support.id)}
      onForbidden={onForbidden}
      onFailure={message => setNotice({ severity: "danger", message })}
    />
  );

  // A seller sees the supports of their portfolio's NITs plus the general ones; with no customers, none.
  if (permissions.data?.customer_scope === "none") {
    return (
      <StatePanel icon={UserX} title="No tienes clientes asignados">
        No hay apoyos para mostrar. Pide a un administrador que te vincule a tu código de vendedor.
      </StatePanel>
    );
  }

  return (
    <div className="space-y-4">
      {view === "general" && !summary.isError && (
        <SupportKpis summary={summary.data} active={state as SupportStateFilter | ""} onSelect={(next) => reset(() => setState(next))} />
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[12rem_1fr_1fr_1fr]">
        {/* What the customer filter covers; a business group's support is one row, «Todo el grupo». */}
        <div className="min-w-0 space-y-1.5">
          <label htmlFor={scopeId} className="block text-[13px] font-medium">Filtrar cliente por</label>
          <Dropdown
            id={scopeId}
            value={customerScope}
            onValueChange={(next) =>
              reset(() => {
                const scope = next as CustomerScope;
                // A customer and a group are different pickers: switching between them starts empty.
                if (scope === "grupo") setCustomer(null);
                else setGroup(null);
                setBranch("");
                setCustomerScope(scope);
              })
            }
            options={CUSTOMER_SCOPE_OPTIONS}
          />
        </div>
        {customerScope === "grupo" ? (
          <BusinessGroupPicker
            selected={group}
            onSelect={(next) => reset(() => setGroup(next))}
            onClear={() => reset(() => setGroup(null))}
          />
        ) : (
          <div className="min-w-0 space-y-2">
            <BasePicker
              config={CUSTOMER_PICKER}
              selected={customer}
              onSelect={(option) =>
                reset(() => {
                  setCustomer(option);
                  setBranch("");
                })
              }
              onClear={() =>
                reset(() => {
                  setCustomer(null);
                  setBranch("");
                })
              }
            />
            {customerScope === "nit_sucursal" && customer && (
              <BranchSelect
                branches={branches.data ?? []}
                value={branch}
                onValueChange={(next) => reset(() => setBranch(next))}
                allLabel="Elige la sucursal"
                isLoading={branches.isPending}
                isError={branches.isError}
                aria-label={`Sucursal de ${customer.label}`}
              />
            )}
          </div>
        )}
        <BasePicker
          config={SUPPLIER_PICKER}
          selected={supplier}
          onSelect={(option) => reset(() => setSupplier(option))}
          onClear={() => reset(() => setSupplier(null))}
        />
        <BasePicker
          config={PRODUCT_PICKER}
          selected={product}
          onSelect={(option) => reset(() => setProduct(option))}
          onClear={() => reset(() => setProduct(null))}
        />
      </div>

      {/* State, class, scope and the other filters on the left; the table's own tools on the right, in the same row. */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <Dropdown
          className="lg:w-44"
          value={state}
          onValueChange={(value) => reset(() => setState(value))}
          options={stateOptions}
          aria-label="Filtrar por estado"
        />
        {/* The temporary activities are a single class: their view has nothing to choose here. */}
        {view === "general" && (
          <Dropdown
            className="lg:w-56"
            value={kind}
            onValueChange={(value) => reset(() => setKind(value))}
            options={kindOptions}
            aria-label="Filtrar por clase de apoyo"
          />
        )}
        <Dropdown
          className="lg:w-56"
          value={scope}
          onValueChange={(value) => reset(() => setScope(value))}
          options={[{ value: ALL, label: "Todos los alcances" }, ...SCOPE_FILTERS.map(({ value, label }) => ({ value, label }))]}
          aria-label="Filtrar por alcance: a quién y a qué aplica"
        />
        <OtherFiltersButton
          filters={otherFilters}
          fields={fields}
          catalogs={catalogs}
          onChange={(next) => reset(() => setStoredFilters(next))}
        />
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            <Button variant="outline" size="sm" className="max-md:h-11" onClick={() => setBulkAttach({ document: null })}>
              <Paperclip aria-hidden="true" />
              Adjuntar soporte
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-11"
              disabled={exportFiltered.isPending || !listed}
              aria-busy={exportFiltered.isPending}
              onClick={() =>
                exportFiltered.mutate(body, {
                  onError: (error) => setNotice({ severity: "danger", message: errorMessage(error) }),
                })
              }
            >
              {exportFiltered.isPending ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              {exportFiltered.isPending ? "Descargando…" : filtered ? "Descargar lo filtrado" : "Descargar todo"}
            </Button>
            <InfoPopover label="Cómo corregir apoyos descargados" iconOnly>
              Descarga los apoyos de la lista en la plantilla de carga, cada uno con su ID. Corrige el archivo y súbelo por
              Carga masiva. Si pasas la fecha inicio a más tarde, se crea un apoyo nuevo y el anterior se vence el día antes.
            </InfoPopover>
          </div>
        )}
      </div>

      <OtherFiltersChips filters={otherFilters} fields={fields} onChange={(next) => reset(() => setStoredFilters(next))} />
      {fieldsQuery.isError && storedFilters.conditions.length > 0 && (
        <Alert severity="warning">
          No se pudo leer la lista de campos: tus otros filtros guardados no se están aplicando.{" "}
          <Button type="button" variant="outline" size="sm" onClick={() => void fieldsQuery.refetch()}>Reintentar</Button>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <Check label="Por revisar" checked={needsReview} onChange={(value) => reset(() => setNeedsReview(value))} />
        <Check label="Con novedades" checked={hasIssues} onChange={(value) => reset(() => setHasIssues(value))} />
        <Check label="Con conflictos" checked={hasConflicts} onChange={(value) => reset(() => setHasConflicts(value))} />
        <Check label="Apoyos dobles" checked={hasDoubles} onChange={(value) => reset(() => setHasDoubles(value))} />
        <Check label="Sin soporte" checked={withoutAttachments} onChange={(value) => reset(() => setWithoutAttachments(value))} />
        {canWrite && selected.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-sm bg-canvas-subtle py-0.5 pl-2 pr-0.5 tabular-nums">
            {selected.length === 1 ? "1 seleccionado" : `${selected.length} seleccionados`}
            <button
              type="button"
              onClick={() => {
                setSelected([]);
                setSelectedVersions({});
              }}
              aria-label="Quitar la selección"
              className="flex size-6 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        )}
        {/* Actions that depend on what is listed or ticked stay with the quick filters. */}
        <span className="flex flex-wrap items-center gap-2 md:ml-auto">
        {canWrite && (alerts.data?.length ?? 0) > 0 && (
          <Button variant="outline" size="sm" className="max-md:h-11" onClick={() => setAlertsOpen(true)}>
            <CalendarClock aria-hidden="true" />
            Programados
            <Badge tone="warning" className="tabular-nums">{alerts.data?.length}</Badge>
          </Button>
        )}
        {canWrite && (selected.length > 0 || filtered) && (
          <Button variant="outline" size="sm" className="max-md:h-11" disabled={selected.length === 0 && !listed} onClick={() => setRetireOpen(true)}>
            <CalendarX2 aria-hidden="true" />
            Anular o vencer
          </Button>
        )}
        {canDelete && (selected.length > 0 || filtered) && (
          <Button variant="danger" size="sm" className="max-md:h-11" disabled={selected.length === 0 && !listed} onClick={() => setDeleteOpen(true)}>
            <Trash2 aria-hidden="true" />
            Eliminar
          </Button>
        )}
        {filtered && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Limpiar filtros
          </Button>
        )}
        </span>
      </div>

      {notice && <Alert severity={notice.severity} onDismiss={() => setNotice(null)}>{notice.message}</Alert>}

      {search.isPending ? (
        <div className="h-72 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando apoyos" />
      ) : search.isError && !result ? (
        <LoadError error={search.error} onRetry={() => search.refetch()} />
      ) : items.length === 0 ? (
        filtered ? (
          <StatePanel
            icon={FileX2}
            title="Ningún apoyo coincide con los filtros"
            action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>}
          >
            Cambia o quita alguno de los filtros.
          </StatePanel>
        ) : (
          <StatePanel icon={FileX2} title="Aún no hay apoyos registrados">
            Los apoyos aparecen aquí cuando termina la importación del archivo de apoyos de proveedores.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", search.isPlaceholderData && "opacity-60")}>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface md:hidden">
            {items.map((support) => (
              <li key={support.id} className={cn("flex items-start", support.state === "inactivo" && "opacity-60")}>
                {canSelect && <RowCheck support={support} checked={selectionIds.includes(support.id)} onChange={() => toggleSelected(support.id)} />}
                <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setOpenId(support.id)}
                  className={cn(
                    "flex min-h-14 w-full flex-col gap-1.5 px-3 py-2.5 text-left",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  )}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm">
                        <span className="font-semibold tabular-nums">{support.product_sku ?? "Todo el portafolio"}</span>
                        {support.product_sku && support.product_description && ` · ${support.product_description}`}
                      </span>
                      <span className="block truncate text-xs">{support.supplier_name ?? "Sin proveedor"}</span>
                      <span className="block truncate text-xs text-text-secondary">{subject(support)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {supportValueText(support)}
                    </span>
                  </span>
                  {/* The three prices, full label above each value: the phone has no room for them side by side in a line. */}
                  <span className="grid w-full grid-cols-3 gap-2 text-xs">
                    {MOBILE_PRICES.map(([field, label]) => (
                      <span key={field} className="min-w-0">
                        <span className="block text-text-secondary">{label}</span>
                        <PriceValue support={support} field={field} align="left" />
                      </span>
                    ))}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StateBadge value={support.state} />
                    <ExpiringMark support={support} />
                    <AttachmentBadge support={support} />
                    <FlagBadges support={support} />
                    <ScopeBadges support={support} />
                  </span>
                </button>
                {/* Outside the row's button: it opens its own list. */}
                {(support.double_count ?? 0) > 0 && (
                  <div className="px-3 pb-2.5">
                    <DoublesBadge support={support} onOpen={setOpenId} />
                  </div>
                )}
                </div>
                {canWrite && <span className="p-1.5">{actions(support)}</span>}
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full min-w-[72rem] table-fixed text-left text-sm">
              <caption className="sr-only">Apoyos de proveedores</caption>
              <colgroup>
                {canSelect && <col style={{ width: 40 }} />}
                {columns.map((column) => (
                  <col key={column.key} style={column.width ? { width: column.width } : undefined} />
                ))}
                {canWrite && <col style={{ width: 52 }} />}
              </colgroup>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  {canSelect && (
                    <th scope="col" rowSpan={grouped ? 2 : undefined} className={cn(th, "w-10")}>
                      <input
                        type="checkbox"
                        checked={pageSelected}
                        disabled={pageIds.length === 0}
                        onChange={togglePage}
                        aria-label="Seleccionar los apoyos de esta página"
                        className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                    </th>
                  )}
                  {groupHeads.map(({ column, span }) =>
                    column.group ? (
                      <th key={column.group.key} scope="colgroup" colSpan={span} className={cn(th, "h-7 border-b border-border pb-0 text-center")}>
                        {column.group.label}
                      </th>
                    ) : (
                      <SortHeader key={column.key} column={column} sortable={sortable} sort={sort} onSort={changeSort} rowSpan={grouped ? 2 : undefined} />
                    )
                  )}
                  {canWrite && (
                    <th scope="col" rowSpan={grouped ? 2 : undefined} className={th}>
                      <span className="sr-only">Acciones</span>
                    </th>
                  )}
                </tr>
                {grouped && (
                  <tr>
                    {columns.filter((column) => column.group).map((column) => (
                      <SortHeader key={column.key} column={column} sortable={sortable} sort={sort} onSort={changeSort} />
                    ))}
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((support) => (
                  // A disabled support stays in the list, muted: it is reversible, not gone.
                  <tr key={support.id} className={cn("hover:bg-primary-subtle", support.state === "inactivo" && "opacity-60")}>
                    {canSelect && (
                      <td className={td}>
                        <input
                          type="checkbox"
                          checked={selectionIds.includes(support.id)}
                          onChange={() => toggleSelected(support.id)}
                          aria-label={`Seleccionar el apoyo de ${support.supplier_name ?? "proveedor"}${support.product_sku ? `, SKU ${support.product_sku}` : ""}`}
                          className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.key} className={cn(td, column.align === "right" && "text-right", column.tight && "px-1.5", column.middle && "align-middle")}>
                        {column.cell(support, { open: () => setOpenId(support.id), openOther: setOpenId, methodLabel, seesCost: !readOnly })}
                      </td>
                    ))}
                    {canWrite && <td className={cn(td, "py-1.5 pl-0 text-right")}>{actions(support)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-text-secondary tabular-nums">
                {numberFormat.format(result.total)} {result.total === 1 ? "apoyo" : "apoyos"}
              </span>
              <Pager page={result.page} size={result.size} total={result.total} count={items.length} onPageChange={setPage} />
            </div>
          )}
          {search.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(search.error)}
            </p>
          )}
        </div>
      )}

      <SupportDetail
        id={openId}
        onClose={() => {
          setOpenId(null);
          setComposeId(null);
        }}
        onOpenOther={(next) => {
          setComposeId(null);
          setOpenId(next);
        }}
        canWrite={canWrite}
        jdhContext={readOnly ? "commercial" : "manage"}
        composing={composeId !== null && composeId === openId}
        onComposingChange={(composing) => setComposeId(composing ? openId : null)}
        onLinkElsewhere={(attachment) => {
          setOpenId(null);
          setComposeId(null);
          setBulkAttach({ document: { id: attachment.document_id, name: attachment.name } });
        }}
      />
      <BulkAttachDialog
        open={bulkAttach !== null}
        onClose={() => setBulkAttach(null)}
        selectedIds={selected}
        filters={attachFilters}
        document={bulkAttach?.document ?? null}
      />
      <ReplacementAlerts open={alertsOpen} onClose={() => setAlertsOpen(false)} alerts={alerts.data ?? []} />
      <RetireDialog
        open={retireOpen}
        onClose={() => setRetireOpen(false)}
        selection={selected.map((supportId) => ({ id: supportId, version: selectedVersions[supportId] }))}
        filter={retireFilter}
        onForbidden={onForbidden}
        onDone={(done) => {
          setRetireOpen(false);
          setSelected([]);
          setSelectedVersions({});
          setNotice({ severity: "success", message: retiredMessage(done) });
        }}
      />
      <DeleteSupportsDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        selection={selected.map((supportId) => ({ id: supportId, version: selectedVersions[supportId] }))}
        filter={retireFilter}
        onForbidden={onForbidden}
        onDone={(deleted) => {
          setDeleteOpen(false);
          setSelected([]);
          setSelectedVersions({});
          setNotice({
            severity: "success",
            message: deleted === 1 ? "Se eliminó 1 apoyo." : `Se eliminaron ${deleted.toLocaleString("es-CO")} apoyos.`,
          });
        }}
      />
      <SupportEditDialog support={editing} onClose={() => setEditId(null)} onForbidden={onForbidden} />
      <SupportVoidDialog support={voiding} onClose={() => setVoidId(null)} onForbidden={onForbidden} />
    </div>
  );
}

/** The prices the mobile row shows, named as everywhere else. */
const MOBILE_PRICES = [
  ["list_price", PRICE_LABELS.list.full],
  ["suggested_price_per", PRICE_LABELS.suggested.full],
  ["supported_price_per", PRICE_LABELS.minimum.full],
] as const;

/** Customer or product the support applies to, for the compact mobile row. */
function subject(support: SupplierSupport): string {
  const group = groupWideName(support);
  const customer = support.customer_name ?? support.customer_group;
  const branch = support.customer_branch_id ? `sucursal ${support.customer_branch_id}` : null;
  const parts = [group ? `Todo el grupo · ${group}` : customer, !group && branch, support.product_brand ?? support.brand].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Aplica a todos los clientes y productos";
}

/**
 * The filters `POST /retire` reads; it would silently drop any other, and reach more than the list
 * shows. The type asks for every filter of the search: a new one left out here does not compile.
 */
function retireFiltersOf(body: SupportSearchBody): Record<Exclude<keyof SupportSearchFilters, "effective_only">, unknown> & SupportSearchFilters {
  return {
    match: body.match,
    conditions: body.conditions,
    q: body.q,
    customer_nits: body.customer_nits,
    customer_branches: body.customer_branches,
    business_groups: body.business_groups,
    supplier_codes: body.supplier_codes,
    product_skus: body.product_skus,
    state: body.state,
    needs_review: body.needs_review,
    has_issues: body.has_issues,
    has_conflicts: body.has_conflicts,
    has_doubles: body.has_doubles,
    has_attachments: body.has_attachments,
    customer_scopes: body.customer_scopes,
    product_scopes: body.product_scopes,
    is_global: body.is_global,
  };
}

/** "Se vencieron 12 apoyos y se anularon 2." The expiry voids the ones not yet started. */
function retiredMessage(result: RetireResult): string {
  const count = (n: number) => `${n.toLocaleString("es-CO")} ${n === 1 ? "apoyo" : "apoyos"}`;
  const parts = [
    result.expired.length > 0 && `se ${result.expired.length === 1 ? "venció" : "vencieron"} ${count(result.expired.length)}`,
    result.voided.length > 0 && `se ${result.voided.length === 1 ? "anuló" : "anularon"} ${count(result.voided.length)}`,
  ].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return "No cambió ningún apoyo.";
  const text = parts.join(" y ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function searchFiltersOf(body: SupportSearchBody): SupportSearchFilters {
  const filters: Partial<SupportSearchBody> = { ...body };
  delete filters.page;
  delete filters.size;
  delete filters.sort;
  return filters as SupportSearchFilters;
}

/** Row tick on the mobile list; its own 44px target, apart from the row that opens the detail. */
function RowCheck({ support, checked, disabled, onChange }: { support: SupplierSupport; checked: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        aria-label={`Seleccionar el apoyo de ${support.supplier_name ?? "proveedor"}${support.product_sku ? `, SKU ${support.product_sku}` : ""}`}
        className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </label>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="inline-flex min-h-8 items-center gap-2 max-md:min-h-11">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      {label}
    </label>
  );
}

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const status = error instanceof ApiError ? error.status : null;
  const title =
    status === 404
      ? "El maestro de apoyos todavía no está disponible"
      : status === 429
        ? "Demasiadas consultas seguidas"
        : "No se pudieron cargar los apoyos";
  const description =
    status === 404
      ? "El API aún no publica este módulo. Cuando se despliegue, los apoyos aparecerán aquí sin cambios en esta pantalla."
      : status === 429
        ? "Espera unos segundos y vuelve a intentarlo."
        : errorMessage(error);
  return (
    <StatePanel
      icon={CloudOff}
      tone="danger"
      title={title}
      action={
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Reintentar
        </Button>
      }
    >
      {description}
    </StatePanel>
  );
}
