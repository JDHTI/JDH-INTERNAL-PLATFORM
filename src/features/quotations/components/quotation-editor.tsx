"use client";

import { useCallback, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CloudUpload,
  FileSpreadsheet,
  FileText,
  FileCheck2,
  FileUp,
  FileX2,
  FilterX,
  HandCoins,
  Hourglass,
  Loader2,
  Lock,
  MessageSquareWarning,
  MoreHorizontal,
  PackageOpen,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Sheet,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCheck,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import ConfirmDeleteDialog from "@/shared/components/ui/confirm-delete-dialog";
import { InfoPopover } from "@/shared/components/ui/info-popover";
import { Input } from "@/shared/components/ui/input";
import { Menu, MenuItem } from "@/shared/components/ui/menu";
import { MultiSelect } from "@/shared/components/ui/multi-select";
import { Switch } from "@/shared/components/ui/switch";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { useStoredPreference } from "@/shared/hooks/use-stored-preference";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { toNumber } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { useBreadcrumbLabel } from "@/shared/store/use-breadcrumb-store";
import SupportDetail from "@/features/supports/components/support-detail";

import { useLineEditor, type LineEditor } from "../hooks/use-line-editor";
import { useLineImport } from "../hooks/use-line-import";
import {
  useBillingCenters,
  useDeleteQuotation,
  useLastSalesRetry,
  useQuotation,
  useUpdateCostCenters,
  useQuotationPermissions,
  useRefreshQuotation,
  useRemoveLine,
  useUpdateOffer,
} from "../hooks/use-quotations";
import { useLineNote, useReviewLines, useStockTotals } from "../hooks/use-list-review";
import { formatCount, formatDateTime, formatDay, isValidated, sentAgoText } from "../lib/format";
import { delegatedFromText } from "../lib/delegation";
import { KIND_COPY } from "../lib/kind";
import { INDICATORS, type Indicator, type Sort, distinctValues, sortLines, supplierOf } from "../lib/line-status";
import { ACTIVATION_PASSED_TEXT, activationPassed } from "../lib/activation";
import { LIST_FILTERS, type ListFilter } from "../lib/list-review";
import { offerLines, offerTotals } from "../lib/offer";
import { goesToAnotherList, targetList } from "../lib/target-list";
import { downloadLinesTemplate, downloadQuotationExcel, downloadQuotationFlatFile } from "../services/quotations.service";
import {
  type ImportResult,
  type Quotation,
  type QuotationLine,
  type ReviewStatus,
  isEditableStatus,
  isListKind,
} from "../types/quotations.types";
import { useOfferDownloads } from "../hooks/use-offer-downloads";
import { ListFilters } from "./list-review-controls";
import MoreFilters from "./more-filters";
import CustomizeFilters from "./customize-filters";
import AddProductsDialog, { EMPTY_DRAFT, type ImportDraft, type ImportPick } from "./add-products-dialog";
import ListNoticeButtons from "./list-notice-buttons";
import BulkPricingPanel from "./bulk-pricing-panel";
import { ExcludedSkus, ListTemplateMenu } from "./list-template";
import CostCentersSelect, {
  type CostChoice,
  NATIONAL_LABEL,
  costCentersLabel,
  costChoiceCodes,
  quotationChoice,
  sameChoice,
} from "./cost-centers-select";
import LineDetailDialog from "./line-detail-dialog";
import { LinesList, LinesTable, type LineSelection, type ReviewControl } from "./lines-table";
import LocalProductDialog from "./local-product-dialog";
import RemoveSelected from "./remove-selected";
import { TotalsTable } from "./offer-document";
import { DelegationEndedNotice } from "./delegation-notice";
import { DeletionNotice, QuotationStatusBadge } from "./quotation-badges";
import QuotationIndicators from "./quotation-indicators";
import { QuotationLoadError, QuotationRulesLink } from "./quotations-gate";
import { ConfirmDialog } from "./confirm-wizard";
import ContinueDialog, { hasNextStep } from "./continue-process";
import AssignCustomerDialog from "./assign-customer-dialog";
import { ReturnDialog, UploadedDialog, ValidateDialog } from "./review-dialogs";
import SupportRequestDialog, { canAskSupport } from "./support-request-dialog";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";

const PAGE_SIZE = 50;

type Download = "xlsx" | "txt" | "template";
const DOWNLOADS: Record<Download, (id: string) => Promise<void>> = {
  xlsx: downloadQuotationExcel,
  txt: downloadQuotationFlatFile,
  template: downloadLinesTemplate,
};

/**
 * The indicators are the main filters; "inactive" and "imported" (what the
 * last paste added or revalidated) are chips that appear only when they apply.
 */
type LineFilter = Indicator | "inactive" | "imported" | "nuevos" | "modificados" | "sin_cambios";

const inactive = (line: QuotationLine) => !line.is_active;
/** Added by hand, from SIESA or created only to quote: not from the sales history or the list. */
const isNew = (line: QuotationLine) => line.origin === "agregado" || line.origin === "local";
/** A price was written for it (confirmed with Enter and saved). */
const isModified = (line: QuotationLine) => line.new_price !== null;

/** The toolbar's own filters, beside the ones the indicators above also are. */
const OWN_FILTERS: Partial<Record<LineFilter, (line: QuotationLine) => boolean>> = {
  inactive,
  nuevos: isNew,
  modificados: isModified,
  sin_cambios: (line) => !isModified(line),
};

/** Stock filters: they add to the others, like «Activos», and exclude each other. */
type StockKey = "con_existencia" | "con_disponible" | "sin_existencia";
type StockFigures = { onHand: number | null; available: number | null };
/** A line without the figure (unknown, or a product only for quoting) is in none of them. */
const STOCK_TESTS: Record<StockKey, (stock: StockFigures) => boolean> = {
  con_existencia: ({ onHand }) => onHand !== null && onHand > 0,
  con_disponible: ({ available }) => available !== null && available > 0,
  sin_existencia: ({ onHand }) => onHand !== null && onHand <= 0,
};
const STOCK_KEYS = Object.keys(STOCK_TESTS) as StockKey[];
const isStockKey = (key: string): key is StockKey => key in STOCK_TESTS;

type ChipKey =
  | "all"
  | "activos"
  | "modificados"
  | "sin_cambios"
  | "nuevos"
  | "objetivo"
  | "rango"
  | "minimo"
  | "apoyo"
  | StockKey
  | "sin_referencia"
  | "local";
/** Every filter a person can keep in the toolbar: the chips and the two dropdowns. */
type ToolbarKey = ChipKey | "categorias" | "proveedores";

type ChipFilter = {
  key: ChipKey;
  label: string;
  help: string;
  forLists: boolean;
  /** It explains a margin standing: no tooltip in the commercial view. */
  margin?: boolean;
  /** A list update's words, where its reference (the list's price) changes them. */
  list?: { label: string; help: string };
};

/**
 * The chips, in the order they show wherever they are: in the toolbar or in «Más filtros».
 * The indicators above are only a summary, so every group they count can be filtered here.
 * «Activos» and the stock ones add to the others (active and modified, with stock available
 * and below the minimum); the rest are one at a time. A list update has the same ones (decided 2026-11-20), except the products
 * only for quoting it cannot have.
 */
const CHIP_FILTERS: ChipFilter[] = [
  { key: "all", label: "Todos", help: "Todas las referencias, activas e inactivas.", forLists: true },
  { key: "activos", label: "Activos", help: "Solo las referencias activas en SIESA. Se suma a los otros filtros.", forLists: true },
  { key: "modificados", label: "Modificados", help: "Solo las referencias a las que les escribiste un precio nuevo.", forLists: true },
  { key: "sin_cambios", label: "Sin cambios", help: "Las referencias que conservan su precio: sin precio nuevo.", forLists: true },
  { key: "nuevos", label: "Ítems nuevos", help: "Las agregadas a mano y los productos creados para cotizar.", forLists: true },
  { key: "objetivo", label: "Cumplen objetivo", help: "El margen con apoyo llega al objetivo o lo supera.", forLists: true, margin: true },
  { key: "rango", label: "En rango", help: "Entre el mínimo y el objetivo.", forLists: true, margin: true },
  { key: "minimo", label: "Bajo mínimo", help: "Por debajo del margen mínimo.", forLists: true, margin: true },
  { key: "apoyo", label: "Con apoyo", help: "Con un apoyo del proveedor que entra en el margen.", forLists: true },
  {
    key: "con_existencia",
    label: "Con existencia",
    help: "Con existencia en las bodegas vendibles de los C.O. elegidos. Se suma a los otros filtros.",
    forLists: true,
  },
  {
    key: "con_disponible",
    label: "Con disponible",
    help: "Con disponible para despachar en las bodegas vendibles de los C.O. elegidos. Se suma a los otros filtros.",
    forLists: true,
  },
  {
    key: "sin_existencia",
    label: "Sin existencia",
    help: "Sin existencia en las bodegas vendibles de los C.O. elegidos. Se suma a los otros filtros.",
    forLists: true,
  },
  {
    key: "sin_referencia",
    label: "Sin precio de referencia",
    help: "El cliente no la compró en la ventana.",
    forLists: true,
    list: { label: "Sin precio en la lista", help: "La lista no tiene precio vigente: el precio nuevo la agrega." },
  },
  { key: "local", label: "Sin SKU en SIESA", help: "Productos creados solo para cotizar.", forLists: false },
];

const TOOLBAR_OPTIONS: { key: ToolbarKey; label: string; forLists: boolean }[] = [
  ...CHIP_FILTERS,
  { key: "categorias", label: "Categorías", forLists: true },
  { key: "proveedores", label: "Proveedores", forLists: true },
];

/** What the toolbar shows until each person chooses: «Todos» is implied when no chip is on. */
const DEFAULT_TOOLBAR: readonly ToolbarKey[] = ["activos", "modificados", "minimo", "con_disponible", "categorias", "proveedores"];
const TOOLBAR_KEYS = new Set<string>(TOOLBAR_OPTIONS.map((option) => option.key));
const parseToolbar = (stored: unknown): readonly ToolbarKey[] | null =>
  Array.isArray(stored) ? stored.filter((key): key is ToolbarKey => typeof key === "string" && TOOLBAR_KEYS.has(key)) : null;

/**
 * The new items first, the latest added on top, then the rest in the order the API gives;
 * a column sort, when chosen, orders everything.
 */
function newFirst(lines: QuotationLine[]): QuotationLine[] {
  const added = lines.filter(isNew).sort((a, b) => (b.position ?? 0) - (a.position ?? 0));
  return added.length === 0 ? lines : [...added, ...lines.filter((line) => !isNew(line))];
}

const EMPTY_FILTER_TEXT: Partial<Record<LineFilter, string>> = {
  nuevos: "Aún no agregaste referencias ni creaste productos para cotizar.",
  modificados: "Aún no confirmaste ningún precio nuevo. Escribe el precio y presiona Enter.",
  sin_cambios: "Todas las referencias tienen precio nuevo.",
  objetivo: "Ninguna línea llega al margen objetivo todavía.",
  rango: "Ninguna línea queda entre el mínimo y el objetivo.",
  minimo: "Ninguna línea queda bajo el mínimo.",
  sin_referencia: "Todas las referencias tienen último precio.",
  local: "Aún no creaste productos para cotizar. Usa «Crear producto».",
  sin_precio: "Todas las referencias activas tienen precio nuevo.",
  apoyo: "Ninguna referencia tiene un apoyo aplicado.",
};

export default function QuotationEditor({
  quotationId,
  basePath,
  rulesBasePath = basePath,
}: {
  quotationId: string;
  basePath: string;
  /** Where the rules link points, when the list it opens from has no rules page of its own. */
  rulesBasePath?: string;
}) {
  const quotation = useQuotation(quotationId);
  const data = quotation.data;
  useBreadcrumbLabel(
    `${basePath}/${quotationId}`,
    data && isListKind(data.kind) ? (data.price_list_name ?? `Lista ${data.price_list_id}`) : data?.customer_name
  );

  if (quotation.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando cotización">
        <div className="h-28 animate-pulse rounded-lg bg-canvas-subtle" />
        <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" />
      </div>
    );
  }
  if (quotation.isError && !quotation.data) {
    return (
      <QuotationLoadError
        error={quotation.error}
        onRetry={() => void quotation.refetch()}
        subject="esta cotización"
        action={
          quotation.error instanceof ApiError && quotation.error.status === 404 ? (
            <Link href={basePath} className={buttonVariants({ variant: "outline" })}>Ver las cotizaciones</Link>
          ) : undefined
        }
      />
    );
  }
  return <Editor quotation={quotation.data} basePath={basePath} rulesBasePath={rulesBasePath} />;
}

function Editor({ quotation, basePath, rulesBasePath }: { quotation: Quotation; basePath: string; rulesBasePath: string }) {
  const router = useRouter();
  // The gate around this screen has already loaded the permissions.
  const permissions = useQuotationPermissions(quotation.kind).data;
  // A list update goes to SIESA only: no customer offer, quantities or products only for quoting.
  const isList = isListKind(quotation.kind);
  // Only the main lists review item by item; a list update goes to validation whole, like a
  // quotation (the API answers 422 to an item review on it).
  const perItemReview = quotation.kind === "principal";
  const copy = KIND_COPY[quotation.kind];
  // The API decides which quotations each person opens (Comercial: its own; a coordinator, a
  // director or a Call Center leader: also their team's; BI and admins: all). Whoever quotes has
  // the whole editor on the ones they may edit (`can_edit`); a team's quotation opens read-only.
  const canManage = permissions?.can_manage === true && quotation.can_edit !== false;
  const canValidate = permissions?.can_validate === true;
  // The commercial view (whoever does not validate) has no margin tooltips; the last sale keeps
  // one, with its invoice number (decided 2026-11-26).
  const marginHints = canValidate;
  const pendingReview = quotation.status === "pendiente_validacion";
  // Prices, lines and refresh change only in a draft or a quotation in correction; sent to the
  // customer, validated, loaded or finished, the API answers 409.
  const editable = canManage && isEditableStatus(quotation.status);
  // Quantities and the offer too, and while BI validates one that never went to a customer
  // (from before the customer states); never once validated or finished.
  const offerEditable = canManage && (isEditableStatus(quotation.status) || (pendingReview && !quotation.sent_at));
  // Which version of the customer's offer was downloaded last, from the top bar or «Continuar
  // proceso»: marking it sent needs a file of the current version.
  const [downloadedVersion, setDownloadedVersion] = useState<number | null>(null);
  const offerFiles = useOfferDownloads(quotation, setDownloadedVersion);
  const offerEmpty = useMemo(() => offerLines(quotation).length === 0, [quotation]);

  const editor = useLineEditor(quotation);
  // The DWH's missing last sales: the notice goes away by itself once the API's retry reads them.
  useLastSalesRetry(quotation);
  const refresh = useRefreshQuotation(quotation.id);
  const removeLine = useRemoveLine(quotation.id);
  const remove = useDeleteQuotation();
  const importer = useLineImport(quotation);
  const [adding, setAdding] = useState(false);
  const [importDraft, setImportDraft] = useState<ImportDraft>(EMPTY_DRAFT);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [removingSku, setRemovingSku] = useState<string | null>(null);
  const [creatingLocal, setCreatingLocal] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [askingSupport, setAskingSupport] = useState(false);
  // A customer quotation only: an internal support is for one customer, never a list.
  // A temporary customer has no NIT in SIESA to register the support on.
  const canAskSupportHere = !isList && !quotation.is_temporary_customer && permissions?.can_request_support === true;
  const supportCandidates = useMemo(
    () => (canAskSupportHere ? quotation.lines.filter(canAskSupport).length : 0),
    [canAskSupportHere, quotation.lines]
  );
  const [filter, setFilter] = useState<LineFilter>("all");
  // «Activos» adds to the filter above instead of replacing it.
  const [onlyActive, setOnlyActive] = useState(false);
  // So do the stock filters, one of them at a time.
  const [stockFilter, setStockFilter] = useState<StockKey | null>(null);
  const [toolbarKeys, setToolbarKeys] = useStoredPreference("jdh-quoter-toolbar-filters", DEFAULT_TOOLBAR, parseToolbar);
  const inToolbar = useMemo(() => new Set(toolbarKeys), [toolbarKeys]);
  // A list update filters by the item's review and by where its price leaves the margin.
  const [listFilter, setListFilter] = useState<ListFilter>("all");
  const stockTotals = useStockTotals(quotation.id, isList);
  const lineNote = useLineNote(quotation.id);
  const reviewLines = useReviewLines(quotation.id);
  // The review of an item changes on its own chip, in the row or in its detail; never in bulk.
  const setReview = (line: QuotationLine, status: ReviewStatus) =>
    reviewLines.mutateAsync({ version: quotation.version, skus: [line.sku], status }).then(
      (result) => {
        const skipped = result.skipped?.[0];
        if (skipped) toast.warning(`${line.description ?? line.sku}: ${skipped.reason}`);
      },
      (failure) => {
        toast.error(errorMessage(failure), { duration: Infinity });
      }
    );
  const reviewControl: ReviewControl | undefined = perItemReview
    ? {
        canEdit: editable,
        canValidate: permissions?.can_validate === true,
        pending: reviewLines.isPending ? (reviewLines.variables?.skus[0] ?? null) : null,
        onChange: (line, status) => void setReview(line, status),
      }
    : undefined;
  // Sending a list update to validation needs one priced active line.
  const pricedCount = useMemo(() => quotation.lines.filter((line) => line.is_active && line.new_price !== null).length, [quotation.lines]);
  const [text, setText] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [dialog, setDialog] = useState<"continue" | "confirm" | "return" | "validate" | "uploaded" | "delete" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [detailLine, setDetailLine] = useState<QuotationLine | null>(null);
  const [agreementId, setAgreementId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<Download | null>(null);
  const q = useDebouncedValue(text.trim().toLowerCase());

  const inactiveCount = useMemo(() => quotation.lines.filter(inactive).length, [quotation.lines]);
  // The options come from this quotation's own lines, so each one lists only what it has.
  const categoryOptions = useMemo(() => distinctValues(quotation.lines, (line) => line.category), [quotation.lines]);
  const supplierOptions = useMemo(() => distinctValues(quotation.lines, supplierOf), [quotation.lines]);

  const imported = useMemo(() => new Set(importer.lastImport ?? []), [importer.lastImport]);
  // The stock each row shows: a list update's comes from the list's warehouses (GET /stock),
  // a quotation's with each line. The filters read the same figures, so both always agree.
  const stockItems = stockTotals.data?.items;
  const stockOf = useCallback(
    (line: QuotationLine): StockFigures => {
      if (isList) {
        const stock = stockItems?.[line.sku];
        return { onHand: toNumber(stock?.on_hand ?? null), available: toNumber(stock?.available ?? null) };
      }
      return { onHand: toNumber(line.stock_on_hand ?? null), available: toNumber(line.stock_available ?? null) };
    },
    [isList, stockItems]
  );
  const visible = useMemo(() => {
    const byCategory = new Set(categories);
    const bySupplier = new Set(suppliers);
    const matching = quotation.lines.filter(
      (line) =>
        (filter === "imported" ? imported.has(line.sku) : (OWN_FILTERS[filter] ?? INDICATORS[filter as Indicator])(line)) &&
        (!onlyActive || line.is_active) &&
        (stockFilter === null || STOCK_TESTS[stockFilter](stockOf(line))) &&
        (listFilter === "all" || LIST_FILTERS[listFilter](line)) &&
        (q === "" || line.sku.toLowerCase().includes(q) || (line.description ?? "").toLowerCase().includes(q)) &&
        (byCategory.size === 0 || byCategory.has(line.category?.trim() ?? "")) &&
        (bySupplier.size === 0 || bySupplier.has(supplierOf(line)?.trim() ?? ""))
    );
    return sort ? sortLines(matching, sort) : newFirst(matching);
  }, [quotation.lines, filter, onlyActive, stockFilter, stockOf, listFilter, q, imported, categories, suppliers, sort]);
  const quickCounts = useMemo(
    () => ({
      ...(Object.fromEntries(
        STOCK_KEYS.map((key) => [key, quotation.lines.filter((line) => STOCK_TESTS[key](stockOf(line))).length])
      ) as Record<StockKey, number>),
      activos: quotation.lines.filter((line) => line.is_active).length,
      modificados: quotation.lines.filter(isModified).length,
      sin_cambios: quotation.lines.filter((line) => !isModified(line)).length,
      nuevos: quotation.lines.filter(isNew).length,
      objetivo: quotation.lines.filter(INDICATORS.objetivo).length,
      rango: quotation.lines.filter(INDICATORS.rango).length,
      minimo: quotation.lines.filter(INDICATORS.minimo).length,
      apoyo: quotation.lines.filter(INDICATORS.apoyo).length,
      sin_referencia: quotation.lines.filter(INDICATORS.sin_referencia).length,
      local: quotation.lines.filter(INDICATORS.local).length,
    }),
    [quotation.lines, stockOf]
  );
  const chips = isList
    ? CHIP_FILTERS.filter((chip) => chip.forLists).map((chip) => (chip.list ? { ...chip, ...chip.list } : chip))
    : CHIP_FILTERS;
  const chipActive = (key: ChipKey) =>
    key === "all"
      ? filter === "all" && !onlyActive && stockFilter === null
      : key === "activos"
        ? onlyActive
        : isStockKey(key)
          ? stockFilter === key
          : filter === key;
  const hiddenChips = chips.filter((chip) => !inToolbar.has(chip.key));
  // How many filters are on inside «Más filtros», so its trigger never hides why the table is short.
  const moreActive =
    hiddenChips.filter((chip) => chip.key !== "all" && chipActive(chip.key)).length +
    (filter === "inactive" || filter === "imported" ? 1 : 0) +
    (!inToolbar.has("categorias") && categories.length > 0 ? 1 : 0) +
    (!inToolbar.has("proveedores") && suppliers.length > 0 ? 1 : 0);
  const lastPage = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const pageLines = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filtered = filter !== "all" || onlyActive || stockFilter !== null || listFilter !== "all" || text.trim() !== "" || categories.length > 0 || suppliers.length > 0;

  const chooseFilter = (next: LineFilter) => {
    setFilter(next);
    // Only the inactive ones and only the active ones would always be empty; what was just
    // imported shows whole, inactive ones included.
    if (next === "inactive" || next === "imported") setOnlyActive(false);
    setPage(1);
  };
  const toggleChip = (key: ChipKey) => {
    if (key === "all") {
      setOnlyActive(false);
      setStockFilter(null);
      chooseFilter("all");
    } else if (isStockKey(key)) {
      setStockFilter(stockFilter === key ? null : key);
      setPage(1);
    } else if (key === "activos") {
      if (!onlyActive && filter === "inactive") setFilter("all");
      setOnlyActive(!onlyActive);
      setPage(1);
    } else {
      chooseFilter(filter === key ? "all" : key);
    }
  };
  const chip = (item: ChipFilter) => (
    <ToggleChip
      key={item.key}
      active={chipActive(item.key)}
      onClick={() => toggleChip(item.key)}
      // A list update's stock arrives on its own: no count until it does.
      count={item.key === "all" || (isStockKey(item.key) && isList && !stockItems) ? undefined : quickCounts[item.key]}
      title={item.margin && !marginHints ? undefined : item.help}
    >
      {item.label}
    </ToggleChip>
  );
  const dropdown = (key: "categorias" | "proveedores", className: string) =>
    key === "categorias"
      ? categoryOptions.length > 0 && (
          <MultiSelect
            key={key}
            label="Categorías"
            allLabel="Todas las categorías"
            options={categoryOptions}
            value={categories}
            onValueChange={(next) => {
              setCategories(next);
              setPage(1);
            }}
            className={className}
          />
        )
      : supplierOptions.length > 0 && (
          <MultiSelect
            key={key}
            label="Proveedores"
            allLabel="Todos los proveedores"
            options={supplierOptions}
            value={suppliers}
            onValueChange={(next) => {
              setSuppliers(next);
              setPage(1);
            }}
            className={className}
          />
        );
  const hiddenDropdowns = (["categorias", "proveedores"] as const).filter((key) => !inToolbar.has(key));
  const hasMore = hiddenChips.length > 0 || hiddenDropdowns.length > 0 || inactiveCount > 0 || Boolean(importer.lastImport);
  const chooseListFilter = (next: ListFilter) => {
    setListFilter(next);
    setPage(1);
  };
  const clearFilters = () => {
    setFilter("all");
    setOnlyActive(false);
    setStockFilter(null);
    setListFilter("all");
    setText("");
    setCategories([]);
    setSuppliers([]);
    setPage(1);
  };

  const busy = editor.unsaved || refresh.isPending || removeLine.isPending || importer.isPending;
  // The latest added go on top, so the rows on their way in head the first page.
  const pending = currentPage === 1 ? importer.pending : [];
  const hasRows = quotation.lines.length > 0 || importer.pending.length > 0;
  const filteredSkus = useMemo(() => visible.map((line) => line.sku), [visible]);

  const selection: LineSelection | undefined = editable
    ? {
        selected,
        scope: filteredSkus,
        toggle: (sku) =>
          setSelected((current) => {
            const next = new Set(current);
            if (!next.delete(sku)) next.add(sku);
            return next;
          }),
        // Every reference of the filter and search, on every page.
        toggleAll: () =>
          setSelected((current) => {
            const next = new Set(current);
            const all = filteredSkus.every((sku) => next.has(sku));
            for (const sku of filteredSkus) {
              if (all) next.delete(sku);
              else next.add(sku);
            }
            return next;
          }),
      }
    : undefined;

  const openImport = () => {
    setImportResult(null);
    setImportError(null);
    setAdding(true);
  };

  /*
   * What was just added shows in the whole list, not filtered: no filter or column sort, on
   * the first page, where the latest added lead (`newFirst`). «Importados», under «Más
   * filtros», still narrows to them.
   */
  const showLatestAdded = () => {
    clearFilters();
    setSort(null);
  };

  /*
   * The dialog closes the moment the list is sent: the table shows what is
   * being added as pending rows. It reopens only when something is left to
   * do: references that do not exist (back in the paste box to correct), or
   * a refusal (the draft is kept as typed).
   */
  const submitImport = (only?: string[]) => {
    const draft = importDraft;
    setAdding(false);
    showLatestAdded();
    importer.run(
      // `only`: the stock review left some of the draft out (API #229).
      only ? { skus: only } : { text: draft.text, skus: draft.picks.map((pick) => pick.sku) },
      {
        onResult: (result) => {
          const summary = [
            result.added.length > 0 ? `${formatCount(result.added.length)} ${result.added.length === 1 ? "agregada" : "agregadas"}` : null,
            result.revalidated.length > 0
              ? `${formatCount(result.revalidated.length)} ${result.revalidated.length === 1 ? "revalidada" : "revalidadas"}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ");
          if (result.not_found.length > 0 || result.inactive.length > 0) {
            setImportDraft({ picks: [], text: result.not_found.join("\n") });
            setImportResult(result);
            setImportError(null);
            setAdding(true);
          } else {
            setImportDraft(EMPTY_DRAFT);
            importer.flash(result.revalidated);
            toast.success(`${summary}. Escribe el precio nuevo en la tabla.`);
          }
        },
        onError: (failure) => {
          setImportResult(null);
          setImportError(errorMessage(failure));
          setAdding(true);
        },
      }
    );
  };

  /*
   * Enter in the dialog's search: only the add. The dialog stays open with its
   * search and results (the added ones marked), and the table keeps its search
   * and filter, so the advisor goes on adding; it goes back to the first page,
   * where the latest added lead.
   */
  const quickAdd = (picks: ImportPick[]) => {
    const skus = picks.map((pick) => pick.sku);
    setImportError(null);
    setPage(1);
    importer.run(
      { skus },
      {
        onResult: (result) => {
          setImportDraft((current) => ({ ...current, picks: current.picks.filter((pick) => !skus.includes(pick.sku)) }));
          importer.flash(result.revalidated);
          if (result.not_found.length > 0 || result.inactive.length > 0) {
            setImportResult(result);
          } else {
            setImportResult(null);
            const name = picks.length === 1 ? (picks[0].description ?? picks[0].sku) : null;
            toast.success(
              result.added.length > 0
                ? name
                  ? `Se agregó ${name}.`
                  : `${formatCount(result.added.length)} ${result.added.length === 1 ? "agregada" : "agregadas"}.`
                : `${formatCount(result.revalidated.length)} ${result.revalidated.length === 1 ? "revalidada" : "revalidadas"}.`
            );
          }
        },
        onError: (failure) => {
          setImportResult(null);
          setImportError(errorMessage(failure));
        },
      }
    );
  };

  const runRemoveLine = (line: QuotationLine) => {
    setRemovingSku(line.sku);
    removeLine.mutate(
      { version: quotation.version, sku: line.sku },
      {
        onSuccess: () => {
          setSelected((current) => {
            const next = new Set(current);
            next.delete(line.sku);
            return next;
          });
          toast.success(`Se quitó ${line.description ?? line.sku} de ${copy.one}.`);
        },
        onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
        onSettled: () => setRemovingSku(null),
      }
    );
  };

  /**
   * The explicit save, on top of the autosave: sends whatever is queued right
   * away and says so. With nothing pending it confirms that all is saved.
   */
  const [savingDraft, setSavingDraft] = useState(false);
  const saveDraft = async () => {
    if (editor.invalid.length > 0) {
      toast.error("Hay celdas que no se pueden leer, marcadas en rojo. Corrígelas para guardar el borrador.", { duration: Infinity });
      return;
    }
    if (editor.state === "conflict") {
      toast.error("La cotización cambió en otra pestaña. Usa «Guardar mis cambios» en el aviso de arriba.", { duration: Infinity });
      return;
    }
    const hadChanges = editor.hasPending();
    setSavingDraft(true);
    const saved = await editor.saveNow();
    setSavingDraft(false);
    // A typed price counts only once confirmed: the save never confirms it on the person's behalf.
    if (saved && editor.unconfirmed.length > 0) {
      toast.warning(
        `${editor.unconfirmed.length === 1 ? "Un precio está escrito" : `${editor.unconfirmed.length} precios están escritos`} sin confirmar. Presiona Enter en cada uno para guardarlo.`,
        { duration: Infinity }
      );
      return;
    }
    if (saved) toast.success(hadChanges ? "Borrador guardado." : "Todo está guardado. El borrador también se guarda solo mientras escribes.");
    else toast.error("No se guardó el borrador. El aviso sobre la tabla dice por qué.", { duration: Infinity });
  };

  const runRefresh = () =>
    refresh.mutate(quotation.version, {
      onSuccess: () =>
        toast.success(
          isList
            ? "Actualización refrescada con la lista, los costos, la última venta y los apoyos de hoy. Tus precios nuevos se conservaron."
            : "Cotización actualizada con las ventas, los costos y los apoyos de hoy. Tus precios nuevos se conservaron."
        ),
      onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
    });

  const download = async (kind: Download) => {
    setDownloading(kind);
    try {
      await DOWNLOADS[kind](quotation.id);
    } catch (failure) {
      toast.error(errorMessage(failure), { duration: Infinity });
    } finally {
      setDownloading(null);
    }
  };

  const confirmDelete = () =>
    remove.mutate(quotation.id, {
      onSuccess: () => {
        toast.success(isList ? `Actualización de la lista ${quotation.price_list_id} eliminada.` : `Cotización de ${quotation.customer_name} eliminada.`);
        router.push(basePath);
      },
      onError: (failure) => setDeleteError(errorMessage(failure)),
    });

  const closeDialog = () => setDialog(null);

  const linesProps = {
    lines: pageLines,
    editor,
    editable,
    onOpenDetail: setDetailLine,
    onRemove: runRemoveLine,
    removing: removingSku,
    canRemove: !busy,
    selection,
    pending,
    highlight: importer.highlight,
    sort,
    onSort: (next: Sort | null) => {
      setSort(next);
      setPage(1);
    },
    stockOf: { quotationId: quotation.id, version: quotation.version },
    withQuantities: !isList && quotation.quote_quantities,
    quantitiesEditable: offerEditable,
    // Only BI, who validates, sees the cost behind the suggested prices.
    showCost: canValidate,
    marginHints,
    basePriceLabel: copy.basePrice,
    // A list update keeps the last sale in a tooltip beside the list's price.
    showLastSale: isList,
    listMeta: isList
      ? {
          stock: stockTotals.data?.items,
          stockState: stockTotals.isPending ? ("loading" as const) : stockTotals.isError ? ("error" as const) : ("ready" as const),
          review: reviewControl,
        }
      : undefined,
  };
  const totals = isList ? null : offerTotals(quotation);
  const title = isList
    ? (quotation.price_list_name ?? `Lista ${quotation.price_list_id}`)
    : quotation.customer_branch_id
      ? `${quotation.customer_name} · Sucursal ${quotation.customer_branch_id}`
      : quotation.customer_name;

  return (
    // A container: the cards, indicators and toolbar adapt to the room the sidebar leaves.
    // Fills the content area up to 2K (FullHD with the rail folded left an empty margin at 1600px);
    // past 2560px it centers, so an ultrawide screen does not stretch the table's rows.
    <div className="@container mx-auto w-full max-w-[2560px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Link
          href={basePath}
          className="inline-flex min-h-8 items-center gap-1 rounded-sm text-sm text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> {isList ? "Actualizaciones" : "Cotizaciones"}
        </Link>
        <QuotationRulesLink basePath={rulesBasePath} label={isList ? "Reglas de precios" : undefined} />
      </div>

      <header className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          {/* A long legal name stays on one line, cut with an ellipsis; the whole name is its tooltip. */}
          <div className="flex min-w-0 items-center gap-x-3">
            <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight" title={title ?? undefined}>
              {title}
            </h1>
            {!perItemReview && (
              <span className="shrink-0">
                <QuotationStatusBadge status={quotation.status} label={quotation.status_label} />
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-secondary">
            {quotation.business_group && (
              <span className="font-medium text-text-primary">
                Grupo empresarial: {quotation.business_group}
                {quotation.group_customers ? ` (${formatCount(quotation.group_customers)} ${quotation.group_customers === 1 ? "cliente" : "clientes"})` : ""}
              </span>
            )}
            <span>Creada por {quotation.created_by}</span>
            {/* Made by a replacement: the owner, the replacement and BI all see whose customer it is. */}
            {quotation.delegated_from && quotation.delegated_from.length > 0 && (
              <span className="font-medium text-text-primary">Por delegación: cliente de {delegatedFromText(quotation.delegated_from)}</span>
            )}
            <QuotationHistory quotation={quotation} />
            <ExcludedSkus quotation={quotation} />
          </div>
        </div>

        {/* The actions keep their row; the name gives up its width instead. */}
        <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:justify-end">
          {/* The save state leads the actions, left of «Refrescar», instead of between two buttons. */}
          {(editable || (offerEditable && !isList && quotation.quote_quantities)) && <AutosaveIndicator editor={editor} />}
          {/* Refresh and save are icons: the labels are their tooltips and accessible names. */}
          {editable && (
            <Button
              variant="outline"
              size="icon"
              onClick={runRefresh}
              disabled={busy}
              aria-label={refresh.isPending ? "Refrescando" : "Refrescar"}
              title={
                isList
                  ? "Refrescar con la lista, los costos, la última venta y los apoyos de hoy"
                  : "Refrescar con las ventas, los costos y los apoyos de hoy"
              }
              className="max-md:size-11"
            >
              <RefreshCw className={cn(refresh.isPending && "animate-spin")} aria-hidden="true" />
            </Button>
          )}
          {editable && (
            <Button
              variant="outline"
              size="icon"
              onClick={() => void saveDraft()}
              disabled={savingDraft}
              aria-label="Guardar borrador"
              title="Guardar borrador"
              className="max-md:size-11"
            >
              {savingDraft ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            </Button>
          )}
          {/*
            The customer's files leave from «Continuar proceso» while there is a process to follow
            (decided 2026-12-10). Here only when there is none: finished, or in BI's hands.
          */}
          {!isList && !hasNextStep(quotation) && (
            <>
              <Button
                variant="outline"
                onClick={() => void offerFiles.download("pdf")}
                disabled={offerFiles.pending !== null || offerEmpty}
                title={offerEmpty ? "La oferta no tiene ítems con precio" : undefined}
                className="max-md:h-11"
              >
                {offerFiles.pending === "pdf" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
                PDF cliente
              </Button>
              <Button
                variant="outline"
                onClick={() => void offerFiles.download("excel")}
                disabled={offerFiles.pending !== null || offerEmpty}
                title={offerEmpty ? "La oferta no tiene ítems con precio" : undefined}
                className="max-md:h-11"
              >
                {offerFiles.pending === "excel" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <FileSpreadsheet aria-hidden="true" />
                )}
                Excel cliente
              </Button>
            </>
          )}
          {/* API #229: the notice for the list's customers, in any status, also once loaded. */}
          {quotation.kind === "lista" && <ListNoticeButtons quotation={quotation} />}
          {canValidate && (
            <Button
              variant="outline"
              onClick={() => void download("template")}
              disabled={downloading !== null}
              title="Excel con todas las líneas y sus costos (cotización del proveedor, inventario y C.O.), para validar contra SIESA"
              className="max-md:h-11"
            >
              {downloading === "template" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sheet aria-hidden="true" />}
              Plantilla
            </Button>
          )}
          {isValidated(quotation.status) && (
            <>
              <Button variant="outline" onClick={() => void download("xlsx")} disabled={downloading !== null} className="max-md:h-11">
                {downloading === "xlsx" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
                Excel SIESA
              </Button>
              <Button variant="outline" onClick={() => void download("txt")} disabled={downloading !== null} className="max-md:h-11">
                {downloading === "txt" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
                Plano SIESA
              </Button>
            </>
          )}
          {quotation.status === "pendiente_carga" && canValidate && (
            <Button onClick={() => setDialog("uploaded")} className="max-md:h-11">
              <FileCheck2 aria-hidden="true" /> Marcar como cargada
            </Button>
          )}
          {pendingReview && canValidate && (
            <>
              <Button variant="outline" onClick={() => setDialog("return")} className="max-md:h-11">
                <Undo2 aria-hidden="true" /> Devolver
              </Button>
              <Button onClick={() => setDialog("validate")} className="max-md:h-11">
                <CheckCircle2 aria-hidden="true" /> Validar
              </Button>
            </>
          )}
          {pendingReview && canManage && !canValidate && (
            <Button variant="outline" onClick={() => setDialog("return")} className="max-md:h-11">
              <Undo2 aria-hidden="true" /> Retirar de validación
            </Button>
          )}
          {/* Only a list update (not the main lists): take references out with its template. */}
          {quotation.kind === "lista" && (
            <ListTemplateMenu quotation={quotation} canUpload={canManage && quotation.status === "borrador" && !busy} />
          )}
          {isList && (
            <Link href={`${basePath}/por-cargar`} className={cn(buttonVariants({ variant: "outline" }), "max-md:h-11")}>
              <CloudUpload aria-hidden="true" /> Por cargar
            </Link>
          )}
          {/* A list update goes to validation whole, like a quotation; the main lists review item by item. */}
          {canManage && isList && !perItemReview && quotation.status === "borrador" && (
            <Button
              onClick={() => setDialog("confirm")}
              disabled={busy || pricedCount === 0}
              title={pricedCount === 0 ? "Escribe al menos un precio nuevo para enviarla a validación." : undefined}
              className="max-md:h-11"
            >
              <Send aria-hidden="true" /> Enviar a validación
            </Button>
          )}
          {/* The one way forward: send it to the customer, record the answer, then a list or the end. */}
          {canManage && hasNextStep(quotation) && (
            <Button onClick={() => setDialog("continue")} disabled={busy} className="max-md:h-11">
              <ArrowRight aria-hidden="true" /> Continuar proceso
            </Button>
          )}
          {/* A finished quotation is kept for good: it is never deleted (the API answers 409). */}
          {canManage && quotation.status !== "finalizada" && (
            <Menu
              align="end"
              trigger={<MoreHorizontal className="size-4" aria-hidden="true" />}
              triggerClassName={cn(buttonVariants({ variant: "ghost", size: "icon" }), "max-md:size-11")}
              triggerLabel={isList ? "Más acciones de la actualización" : "Más acciones de la cotización"}
            >
              <MenuItem
                onClick={() => {
                  setDeleteError(null);
                  setDialog("delete");
                }}
              >
                <Trash2 aria-hidden="true" /> {isList ? "Eliminar actualización" : "Eliminar cotización"}
              </MenuItem>
            </Menu>
          )}
        </div>
      </header>

      <CustomerCards
        quotation={quotation}
        canChangeCenter={editable && !busy}
        onAssign={!isList && editable && !busy && quotation.is_temporary_customer ? () => setAssigning(true) : undefined}
      />
      {!isList && quotation.is_temporary_customer && (
        <AssignCustomerDialog quotation={quotation} open={assigning} onOpenChange={setAssigning} />
      )}
      {/* The figures right under who and where: how the quotation stands before anything else. */}
      {/* A list update shows the same figures (decided 2026-11-20); only the main lists keep their review panel. */}
      {quotation.lines.length > 0 && !perItemReview && <QuotationIndicators lines={quotation.lines} forList={isList} marginHints={marginHints} />}
      <ReviewBanner quotation={quotation} canManage={canManage} canValidate={canValidate} />
      {/* A draft never sent to validation is deleted 30 days after it was created; the API says when. */}
      <DeletionNotice deletedOn={quotation.deleted_on} />
      {quotation.can_edit === false && <DelegationEndedNotice reason={quotation.read_only_reason} />}
      <Warnings quotation={quotation} />

      {quotation.lines.length > 0 && perItemReview && (
        <ListFilters lines={quotation.lines} active={listFilter} onSelect={chooseListFilter} withReview />
      )}

      {editable && hasRows && (
        <BulkPricingPanel
          quotation={quotation}
          selected={selected}
          filteredSkus={filteredSkus}
          onSelectionChange={setSelected}
          disabled={busy}
          marginLegend={marginHints}
        />
      )}

      {/* Quantities save in every status, so the status shows whenever something can be typed. */}
      {(editable || (offerEditable && !isList && quotation.quote_quantities)) && <SaveStatus editor={editor} />}

      {/*
        Two rows across the whole container: the filters each person chose to keep at hand
        (the rest wait in «Más filtros») and, under them, the actions on the references:
        «Agregar productos» alone on the left, the others on the right.
      */}
      <div className={cn("space-y-2", !hasRows && "hidden")}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full @xl:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
            <Input
              type="search"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setPage(1);
              }}
              placeholder="Referencia o descripción"
              aria-label="Buscar por referencia o descripción"
              className="pl-9 max-md:h-11"
            />
          </div>
          {chips.some((item) => inToolbar.has(item.key)) && (
            <div role="group" aria-label="Filtros rápidos" className="flex flex-wrap gap-2">
              {chips.filter((item) => inToolbar.has(item.key)).map(chip)}
            </div>
          )}
          {inToolbar.has("categorias") && dropdown("categorias", "w-full @xl:w-52")}
          {inToolbar.has("proveedores") && dropdown("proveedores", "w-full @xl:w-52")}
          {hasMore && (
          <MoreFilters active={moreActive}>
            {hiddenChips.length > 0 && (
              <div role="group" aria-label="Filtros de la línea" className="flex flex-wrap gap-2">
                {hiddenChips.map(chip)}
              </div>
            )}
            {hiddenDropdowns.map((key) => dropdown(key, "w-full"))}
            {(inactiveCount > 0 || importer.lastImport) && (
              <div role="group" aria-label="Estado de la línea" className="flex flex-wrap gap-2">
                {inactiveCount > 0 && (
                  <ToggleChip active={filter === "inactive"} onClick={() => chooseFilter(filter === "inactive" ? "all" : "inactive")} count={inactiveCount}>
                    Inactivas
                  </ToggleChip>
                )}
                {importer.lastImport && (
                  <ToggleChip
                    active={filter === "imported"}
                    onClick={() => chooseFilter(filter === "imported" ? "all" : "imported")}
                    count={importer.isPending ? null : importer.lastImport.length}
                  >
                    Última importación
                  </ToggleChip>
                )}
              </div>
            )}
          </MoreFilters>
          )}
          <CustomizeFilters
            options={isList ? [...chips, ...TOOLBAR_OPTIONS.filter((option) => option.key === "categorias" || option.key === "proveedores")] : TOOLBAR_OPTIONS}
            shown={inToolbar}
            onChange={setToolbarKeys}
            defaults={DEFAULT_TOOLBAR}
          />
          <Button variant="ghost" onClick={clearFilters} disabled={!filtered} className="max-md:h-11">
            <FilterX aria-hidden="true" /> Borrar filtros
          </Button>
        </div>
        {canManage && (
          // Next to the references they work on, not among the quotation's own actions. Adding
          // products is the usual step: it stands on the left, solid, with the removal of the
          // selected ones beside it; the rest go right.
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {editable && (
              <Button onClick={openImport} disabled={busy} className="max-md:h-11">
                <PackagePlus aria-hidden="true" /> Agregar productos
              </Button>
            )}
            {/* Shows only while references are selected (it renders nothing otherwise). */}
            {editable && <RemoveSelected quotation={quotation} selected={selected} onSelectionChange={setSelected} disabled={busy} />}
            <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
              {offerEditable && !isList && <QuantitiesSwitch quotation={quotation} disabled={busy} />}
              {supportCandidates > 0 && (
                <Button variant="outline" onClick={() => setAskingSupport(true)} disabled={busy} className="max-md:h-11">
                  <HandCoins aria-hidden="true" /> Solicitar margen autorizado
                </Button>
              )}
              {editable && !isList && (
                <Button variant="outline" onClick={() => setCreatingLocal(true)} disabled={busy} className="max-md:h-11">
                  <PackageOpen aria-hidden="true" /> Crear producto
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {!hasRows && isList ? (
        <StatePanel
          icon={PackagePlus}
          title="La lista no tiene precios vigentes"
          action={
            editable ? (
              <Button onClick={openImport} disabled={busy} className="max-md:h-11">
                <PackagePlus aria-hidden="true" /> Agregar productos
              </Button>
            ) : undefined
          }
        >
          SIESA no tiene precios vigentes en la lista {quotation.price_list_id}.
          {editable && " Agrega las referencias que vas a cargar: cada una trae su costo, precios sugeridos y apoyos."}
        </StatePanel>
      ) : !hasRows ? (
        <StatePanel
          icon={PackagePlus}
          title="El cliente no tiene ventas en la ventana"
          action={
            editable ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={openImport} disabled={busy} className="max-md:h-11">
                  <PackagePlus aria-hidden="true" /> Agregar productos
                </Button>
                <Button variant="outline" onClick={() => setCreatingLocal(true)} disabled={busy} className="max-md:h-11">
                  <PackageOpen aria-hidden="true" /> Crear producto
                </Button>
              </div>
            ) : undefined
          }
        >
          No compró nada en los últimos {quotation.window_months} meses, así que no hay último precio de qué partir.
          {editable &&
            " Agrega las referencias que le vas a cotizar: cada una trae sus precios sugeridos, apoyos e impuesto al consumo. Si no existe en el portafolio, créala solo para cotizar."}
        </StatePanel>
      ) : visible.length === 0 && pending.length === 0 ? (
        <StatePanel
          icon={FileX2}
          title="Ninguna referencia coincide"
          action={<Button variant="outline" onClick={clearFilters}>Borrar filtros</Button>}
        >
          {(text.trim() === "" && categories.length === 0 && suppliers.length === 0 && EMPTY_FILTER_TEXT[filter]) ||
            "Prueba con otra referencia, menos palabras de la descripción, u otras categorías o proveedores."}
        </StatePanel>
      ) : (
        <div className="@container space-y-3">
          <LinesList {...linesProps} />
          <LinesTable {...linesProps} />
          {totals && (
            <section aria-labelledby="offer-totals-title" className="rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="space-y-1">
                  <h2 id="offer-totals-title" className="text-base font-semibold">Consolidado de la oferta</h2>
                  <p className="max-w-md text-[13px] text-text-secondary">
                    Suma los ítems de la oferta que tienen cantidad, con el IVA de cada tarifa sobre su base. Es lo que sale en
                    la vista previa, el Excel y el PDF.
                  </p>
                </div>
                <TotalsTable totals={totals} className="md:ml-0" />
              </div>
            </section>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-text-secondary">
              {formatCount(visible.length)} {visible.length === 1 ? "referencia" : "referencias"}
              {filtered && ` de ${formatCount(quotation.lines.length)}`}
            </span>
            <Pager page={currentPage} size={PAGE_SIZE} total={visible.length} count={pageLines.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      {!isList && (
        <ContinueDialog
          quotation={quotation}
          basePath={basePath}
          open={dialog === "continue"}
          onOpenChange={(open) => !open && closeDialog()}
          downloaded={downloadedVersion === quotation.version}
          onDownloaded={setDownloadedVersion}
        />
      )}
      {isList && !perItemReview && (
        <ConfirmDialog quotation={quotation} open={dialog === "confirm"} onOpenChange={(open) => !open && closeDialog()} />
      )}
      <ReturnDialog
        quotation={quotation}
        open={dialog === "return"}
        onOpenChange={(open) => !open && closeDialog()}
        asValidator={canValidate}
      />
      <ValidateDialog quotation={quotation} open={dialog === "validate"} onOpenChange={(open) => !open && closeDialog()} />
      <UploadedDialog quotation={quotation} open={dialog === "uploaded"} onOpenChange={(open) => !open && closeDialog()} />
      {offerFiles.dialog}
      <AddProductsDialog
        quotation={quotation}
        open={adding}
        onOpenChange={(open) => {
          setAdding(open);
          // Reopened to correct a paste: the revalidated rows flash once the table is visible again.
          if (!open && importResult) {
            importer.flash(importResult.revalidated);
            setImportResult(null);
          }
        }}
        draft={importDraft}
        onDraftChange={setImportDraft}
        result={importResult}
        error={importError}
        onSubmit={submitImport}
        adding={importer.pending}
        busy={importer.isPending}
        onQuickAdd={quickAdd}
      />
      {canAskSupportHere && (
        <SupportRequestDialog quotation={quotation} preselected={selected} open={askingSupport} onOpenChange={setAskingSupport} />
      )}
      <LocalProductDialog
        quotation={quotation}
        open={creatingLocal}
        onOpenChange={setCreatingLocal}
        onCreated={(sku) => {
          // Shown in the whole list, on top: it is the latest added. «Sin SKU en SIESA» still filters to them.
          showLatestAdded();
          importer.flash([sku]);
        }}
      />
      <LineDetailDialog
        line={detailLine ? (quotation.lines.find((line) => line.sku === detailLine.sku) ?? detailLine) : null}
        item={
          isList
            ? {
                quotationId: quotation.id,
                canEdit: editable,
                saveNote: (note) => lineNote.mutateAsync({ version: quotation.version, sku: detailLine?.sku ?? "", note }),
                review: reviewControl,
              }
            : undefined
        }
        forList={isList}
        showCost={canValidate}
        onClose={() => setDetailLine(null)}
        onOpenAgreement={(id) => {
          setDetailLine(null);
          setAgreementId(id);
        }}
      />
      <SupportDetail id={agreementId} onClose={() => setAgreementId(null)} />
      <ConfirmDeleteDialog
        open={dialog === "delete"}
        onOpenChange={(open) => !open && closeDialog()}
        title={isList ? "¿Eliminar esta actualización?" : "¿Eliminar esta cotización?"}
        confirmLabel={isList ? "Eliminar actualización" : "Eliminar cotización"}
        onConfirm={confirmDelete}
        isPending={remove.isPending}
        error={deleteError}
      >
        Los precios nuevos de {title} se pierden; los archivos ya descargados no cambian.
      </ConfirmDeleteDialog>
    </div>
  );
}

type Fact = [label: string, value: React.ReactNode, hint?: React.ReactNode];

/**
 * What the family is, from the API (`pricing.family` / `customer_family`): it comes from the SIESA
 * list, not from the product, and decides the cost factor and the margin column used as target.
 */
const FAMILY_HINT = (
  <span className="space-y-2">
    <span className="block">
      El grupo de la lista de precios: Food Service, Mayoristas o Market. Sale de la lista SIESA; si la lista no es de
      ninguno, del canal del cliente. En una cotización, un cliente con margen Mayoristas es siempre Mayoristas.
    </span>
    <span className="block">
      Define dos cosas en cada referencia: el incremento sobre el costo (en «Ajuste de criterios») y qué margen del maestro de
      productos es el objetivo: el de su mismo grupo (Food Service, Mayoristas o Market Apartadó).
    </span>
  </span>
);

/**
 * The customer's facts in three groups, each answering one question: who the
 * customer is, which list the prices go to, and where the cost comes from.
 * Three cards side by side instead of one long line of label-value pairs.
 */
function CustomerCards({
  quotation,
  canChangeCenter,
  onAssign,
}: {
  quotation: Quotation;
  canChangeCenter: boolean;
  /** A temporary customer's quotation that can still be edited: assign it a SIESA customer. */
  onAssign?: () => void;
}) {
  const sharedList = quotation.price_list_customers;
  const temporary = quotation.is_temporary_customer ? quotation.temporary_customer : null;
  const listFacts: Fact[] = [
    [
      "Lista SIESA",
      <span key="list" className="block truncate" title={quotation.price_list_name ?? undefined}>
        <span className="font-mono">{quotation.price_list_id ?? "—"}</span>
        {quotation.price_list_name && <span className="text-text-secondary"> · {quotation.price_list_name}</span>}
      </span>,
    ],
    ["Familia", quotation.price_family_label ?? "—", FAMILY_HINT],
  ];
  const groups: { title: string; badge?: React.ReactNode; action?: React.ReactNode; facts: Fact[] }[] =
    isListKind(quotation.kind)
      ? [
          {
            title: "Lista de precios",
            facts: [
              ...listFacts,
              ["Clientes", sharedList ? `${formatCount(sharedList)} con sucursales activas` : "Sin clientes activos"],
            ],
          },
          {
            title: "Origen",
            facts: [
              [
                "Desde",
                quotation.source === "cliente" ? (
                  <span key="from" className="block truncate">
                    {quotation.customer_name} <span className="font-mono text-text-secondary">NIT {quotation.customer_nit}</span>
                  </span>
                ) : (
                  "La lista, por su código o nombre"
                ),
              ],
              ["Canal", quotation.channel ?? "Sin canal: margen Food Service"],
              ["Última venta", quotation.source === "cliente" ? "Del cliente, últimos 12 meses" : "De los clientes de la lista, últimos 12 meses"],
            ],
          },
          {
            title: "Centro de operación y despacho",
            facts: [
              ["C.O.", <CostCentersField key="co" quotation={quotation} editable={canChangeCenter} />],
              ["Regional", <RegionalFact key="regional" quotation={quotation} />],
              ["Bodega", quotation.stock_source ?? "—"],
            ],
          },
        ]
      : [
    temporary
      ? {
          title: "Cliente",
          // Not in SIESA yet: registered on this quotation only.
          badge: <Badge tone="warning" className="px-1.5 py-0 text-xs">Temporal</Badge>,
          // Once the customer exists in SIESA, the quotation moves to it (API #185).
          action: onAssign && (
            <Button variant="outline" size="sm" onClick={onAssign} className="max-md:h-11">
              <UserCheck aria-hidden="true" /> Asignar cliente
            </Button>
          ),
          facts: [
            ["Razón social", temporary.legal_name],
            ...(temporary.trade_name ? [["Nombre comercial", temporary.trade_name] as Fact] : []),
            ["NIT", temporary.nit ? <span key="nit" className="font-mono">{temporary.nit}</span> : "Sin NIT"],
          ],
        }
      : quotation.business_group
        ? {
            title: "Grupo empresarial",
            // The channel and the list are the ones most of the group's branches have.
            facts: [
              ["Grupo", quotation.business_group],
              ["Clientes", quotation.group_customers ? formatCount(quotation.group_customers) : "—"],
              ["Canal", quotation.channel ?? "Sin canal"],
            ],
          }
        : {
            title: "Cliente",
            facts: [
              ["NIT", <span key="nit" className="font-mono">{quotation.customer_nit}</span>],
              // Per branch (API #124): that branch's supports replace the NIT's and the group's.
              [
                "Sucursal",
                quotation.customer_branch_id ? (
                  <span key="branch" className="font-mono" title="Los apoyos de esta sucursal reemplazan a los del NIT y a los del grupo">
                    {quotation.customer_branch_id}
                  </span>
                ) : (
                  <span key="branch" title="Aplica el apoyo del NIT o, si no hay, el del grupo; los de sucursal no">Todo el NIT</span>
                ),
              ],
              ["Canal", quotation.channel ?? "Sin canal"],
              ["Vendedor", quotation.salesperson_name ?? "—"],
            ],
          },
    {
      title: "Lista de precios",
      facts: temporary
        ? [["Lista SIESA", "Sin lista: al validar se le crea una nueva"]]
        : [
            [
              "Lista SIESA",
              <span key="list" className="block truncate" title={quotation.price_list_name ?? undefined}>
                <span className="font-mono">{quotation.price_list_id ?? "—"}</span>
                {quotation.price_list_name && <span className="text-text-secondary"> · {quotation.price_list_name}</span>}
              </span>,
            ],
            // The advisor chose another of the customer's lists to update (API #254).
            ...(quotation.list_action === "actualizacion" && goesToAnotherList(quotation)
              ? [["Se actualiza", <span key="target" className="font-mono">{targetList(quotation)}</span>] as Fact]
              : []),
            ["Familia", quotation.price_family_label ?? "—", FAMILY_HINT],
            ["Ventana", `${quotation.window_months} meses`],
          ],
    },
    {
      title: "Centro de operación y despacho",
      facts: [
        ["C.O.", <CostCentersField key="co" quotation={quotation} editable={canChangeCenter} />],
        ["Regional", <RegionalFact key="regional" quotation={quotation} />],
        ["Bodega", quotation.stock_source ?? "—"],
      ],
    },
  ];
  return (
    <div className="grid gap-3 @3xl:grid-cols-3">
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title} className="min-w-0 rounded-lg border border-border bg-surface px-4 py-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              {group.title}
              {group.badge}
            </h2>
            {group.action && <span className="ml-auto">{group.action}</span>}
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            {group.facts.map(([label, value, hint]) => (
              <div key={label} className="contents">
                <dt className="flex items-center gap-0.5 text-text-secondary">
                  {label}
                  {hint && (
                    <InfoPopover label={`Qué es «${label}»`} iconOnly className="-my-1 size-5">
                      {hint}
                    </InfoPopover>
                  )}
                </dt>
                <dd className="min-w-0">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/**
 * Where the cost of every line comes from: Nacional or one or more operation
 * centers (a customer billed from several centers starts Nacional), each one
 * narrowed to some of its warehouse groups if ticked. While several centers
 * are ticked, the dropdown marks the costliest before applying.
 * Changing it recalculates every line, keeps the new prices and sends the
 * quotation back to draft, so it asks first. No notes under it: the card stays
 * as compact as the other two.
 */
function CostCentersField({ quotation, editable }: { quotation: Quotation; editable: boolean }) {
  const id = useId();
  const update = useUpdateCostCenters(quotation.id);
  const centers = useBillingCenters();
  const [choice, setChoice] = useState<CostChoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = quotationChoice(quotation, centers.data);

  if (!editable) {
    const groups = costChoiceCodes(current);
    return (
      <span title={quotation.cost_warehouses?.length ? `Bodegas: ${quotation.cost_warehouses.join(", ")}` : undefined}>
        {costCentersLabel(current.centers, centers.data)}
        {current.groups.length > 0 && <span className="text-text-secondary"> · {groups}</span>}
      </span>
    );
  }

  const apply = () => {
    if (!choice) return;
    setError(null);
    update.mutate(
      { version: quotation.version, codes: choice.centers, groups: choice.groups },
      {
        onSuccess: () => {
          setChoice(null);
          toast.success("Precios recalculados con el nuevo C.O. Tus precios nuevos se conservaron.");
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="sr-only">C.O. del que sale el costo</label>
      {/* Apply and cancel sit beside the dropdown, as two icons: the card stays as compact as the others. */}
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <CostCentersSelect
            id={id}
            quotation={quotation}
            value={choice ?? current}
            onChange={(next) => setChoice(sameChoice(next, current) ? null : next)}
            disabled={update.isPending}
          />
        </div>
        {choice && (
          <>
            <Button
              size="icon-sm"
              onClick={apply}
              disabled={update.isPending}
              aria-label={`Cambiar a ${costChoiceCodes(choice)}`}
              aria-describedby={`${id}-apply`}
              title={`Cambiar a ${costChoiceCodes(choice)}`}
              className="max-md:size-11"
            >
              {update.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => setChoice(null)}
              disabled={update.isPending}
              aria-label="Cancelar el cambio de C.O."
              title="Cancelar"
              className="max-md:size-11"
            >
              <X aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      {choice && (
        <p id={`${id}-apply`} className="text-xs text-text-secondary">
          Al cambiarlo se recalculan todas las líneas y vuelve a borrador.
        </p>
      )}
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </div>
  );
}

/** "EJE CAFETERO" → "Eje Cafetero". */
const titleCase = (text: string) =>
  text.toLocaleLowerCase("es-CO").replace(/(^|\s)(\p{L})/gu, (_, space: string, letter: string) => space + letter.toLocaleUpperCase("es-CO"));

/**
 * The regionals of the centers the cost comes from, from the centers master (Antioquia, Oriente…),
 * or Nacional with none. `quotation.regional_label` is only the liquor tax regional (Costa when
 * billed from 004, Nacional otherwise), so it shows apart when it says Costa and no center does.
 */
function RegionalFact({ quotation }: { quotation: Quotation }) {
  const centers = useBillingCenters();
  if (quotation.cost_centers.length === 0 && quotation.regional !== "costa") return <>{NATIONAL_LABEL}</>;
  const byCode = new Map((centers.data ?? []).map((center) => [center.code, center]));
  const names = [
    ...new Set(
      quotation.cost_centers.map((code) => {
        const center = byCode.get(code);
        return titleCase(center?.regional_name || center?.name || code);
      })
    ),
  ];
  const shown = names.length > 0 ? names.join(", ") : NATIONAL_LABEL;
  const costaTax = quotation.regional === "costa" && !names.some((name) => name.toLocaleLowerCase("es-CO") === "costa");
  return (
    <span>
      {shown}
      {costaTax && <span className="text-text-secondary"> · impuesto licores: Costa</span>}
    </span>
  );
}

/** When the quotation was built, confirmed and validated, and by whom: on demand, not on screen. */
function QuotationHistory({ quotation }: { quotation: Quotation }) {
  const by = (person: string | null) => (person ? ` por ${person}` : "");
  const events: [string, string][] = [
    ["Armada", formatDateTime(quotation.built_at)],
    ...(quotation.cost_cut_date ? [["Costo al corte", formatDay(quotation.cost_cut_date)] as [string, string]] : []),
    ...(quotation.sent_at
      ? [
          [
            (quotation.send_count ?? 1) > 1 ? `Enviada al cliente (${quotation.send_count} envíos)` : "Enviada al cliente",
            `${formatDateTime(quotation.sent_at)}${by(quotation.sent_by ?? null)}`,
          ] as [string, string],
        ]
      : []),
    ...(quotation.responded_at && quotation.customer_response_label
      ? [
          [`Respuesta: ${quotation.customer_response_label.toLowerCase()}`, `${formatDateTime(quotation.responded_at)}${by(quotation.responded_by ?? null)}`] as [
            string,
            string,
          ],
        ]
      : []),
    ...(quotation.finished_at
      ? [["Finalizada", `${formatDateTime(quotation.finished_at)}${by(quotation.finished_by ?? null)}`] as [string, string]]
      : []),
    ...(quotation.confirmed_at
      ? [["Lista solicitada", `${formatDateTime(quotation.confirmed_at)}${by(quotation.confirmed_by)}`] as [string, string]]
      : []),
    ...(quotation.validated_at
      ? [["Validada", `${formatDateTime(quotation.validated_at)}${by(quotation.validated_by)}`] as [string, string]]
      : []),
    ...(quotation.uploaded_at
      ? [["Cargada en SIESA", `${formatDateTime(quotation.uploaded_at)}${by(quotation.uploaded_by)}`] as [string, string]]
      : []),
  ];
  return (
    <InfoPopover label="Historial" title="Historial de la cotización">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {events.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-text-secondary">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </InfoPopover>
  );
}

/**
 * Where the quotation stands in the review, in words: why it came back, what
 * it is waiting for and what was asked, or what was released.
 */
function ReviewBanner({ quotation, canManage, canValidate }: { quotation: Quotation; canManage: boolean; canValidate: boolean }) {
  const target = targetList(quotation) ?? "—";
  // On a creation the validator names the list, so until validation there is no code to show.
  const plan =
    quotation.list_action === "creacion"
      ? quotation.export_price_list_id
        ? `Crear la lista ${target}${quotation.new_list_name ? ` (${quotation.new_list_name})` : ""}`
        : "Crear una lista nueva"
      : `Actualizar la lista ${target}`;
  const activation = quotation.activation_date ? `, activa desde el ${formatDay(quotation.activation_date)}` : "";
  const failing = quotation.below_rule_count;

  if (quotation.status === "borrador" && quotation.review_note) {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-warning-surface px-4 py-3 text-sm">
        <MessageSquareWarning className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
        <p>
          <strong>Devuelta a borrador:</strong> {quotation.review_note}
        </p>
      </div>
    );
  }
  const answerNote = quotation.response_note ? ` Nota: ${quotation.response_note}` : "";
  if (quotation.status === "enviada") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-info-surface px-4 py-3 text-sm">
        <Send className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
        <p>
          <strong>
            {quotation.sent_at ? `${sentAgoText(quotation.sent_at, quotation.send_count)} (${formatDateTime(quotation.sent_at)})` : "Enviada al cliente"}.
          </strong>{" "}
          Los precios y la oferta quedan como los recibió el cliente.
          {canManage && " Cuando responda, registra su respuesta en «Continuar proceso»."}
        </p>
      </div>
    );
  }
  if (quotation.status === "aceptada") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-success-surface px-4 py-3 text-sm">
        <ThumbsUp className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
        <p>
          <strong>Aceptada por el cliente{quotation.responded_at ? ` el ${formatDateTime(quotation.responded_at)}` : ""}.</strong>
          {answerNote}
          {quotation.review_note && <span className="mt-1 block">Devuelta por el área BI: {quotation.review_note}</span>}
          {canManage && (
            <span className="mt-1 block">En «Continuar proceso» llevas los precios a una lista de SIESA, o la finalizas.</span>
          )}
        </p>
      </div>
    );
  }
  if (quotation.status === "rechazada") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-danger-surface px-4 py-3 text-sm">
        <ThumbsDown className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
        <p>
          <strong>Rechazada por el cliente{quotation.responded_at ? ` el ${formatDateTime(quotation.responded_at)}` : ""}.</strong>
          {answerNote}
          {canManage && <span className="mt-1 block">En «Continuar proceso» la corriges para enviarla de nuevo, o la finalizas.</span>}
        </p>
      </div>
    );
  }
  if (quotation.status === "en_correccion") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-warning-surface px-4 py-3 text-sm">
        <RotateCcw className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
        <p>
          <strong>En corrección.</strong> Edítala y envíala de nuevo desde «Continuar proceso».
          {quotation.customer_response_label && ` Respuesta anterior del cliente: ${quotation.customer_response_label.toLowerCase()}.`}
          {answerNote}
        </p>
      </div>
    );
  }
  if (quotation.status === "finalizada") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-canvas-subtle px-4 py-3 text-sm">
        <Lock className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
        <p>
          <strong>
            Finalizada{quotation.finished_at ? ` el ${formatDateTime(quotation.finished_at)}` : ""}
            {quotation.finished_by ? ` por ${quotation.finished_by}` : ""}.
          </strong>
          {quotation.customer_response_label && ` Respuesta del cliente: ${quotation.customer_response_label.toLowerCase()}.`}
          {answerNote} Queda para consultar y descargar; no se edita ni se borra.
        </p>
      </div>
    );
  }
  if (quotation.status === "pendiente_validacion") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-warning-surface px-4 py-3 text-sm">
        <Hourglass className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
        <p>
          <strong>{plan}{activation}.</strong>{" "}
          {canValidate
            ? `Revisa los precios y valídala para liberar el Excel y el plano${quotation.list_action === "creacion" ? " (al validar le pones el código a la lista)" : ""}, o devuélvela al asesor con una nota.`
            : canManage
              ? "Espera la validación del área BI; mientras tanto no se puede editar. Si necesitas cambiar algo, retírala de validación."
              : "Espera la validación del área BI."}
          {failing > 0 && (
            <span className="mt-1 block">
              {failing === 1 ? "1 referencia con precio nuevo queda" : `${formatCount(failing)} referencias con precio nuevo quedan`} bajo la
              regla (bajo el mínimo, sin objetivo o sin costo); el indicador «Inferior al mínimo» las muestra.
            </span>
          )}
        </p>
      </div>
    );
  }
  if (quotation.status === "pendiente_carga") {
    const done =
      quotation.list_action === "creacion"
        ? `Validada para crear la lista ${target}${quotation.new_list_name ? ` (${quotation.new_list_name})` : ""}`
        : `Validada para actualizar la lista ${target}`;
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-info-surface px-4 py-3 text-sm">
        <FileUp className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
        <p>
          <strong>{done}{activation}.</strong>{" "}
          {canValidate
            ? "Descarga el Excel y el plano, cárgalos en SIESA y márcala como cargada."
            : "Falta que el área BI la cargue en SIESA."}
          {quotation.list_action === "creacion" && " Asignar la lista nueva al cliente se hace a mano en SIESA."}
          {canManage && " Ya no se edita: puedes descargar la oferta en PDF o Excel para el cliente."}
          {/* The API dates the files today when the start passed since validating. */}
          {activationPassed(quotation.activation_date) && ` ${ACTIVATION_PASSED_TEXT}`}
        </p>
      </div>
    );
  }
  if (quotation.status === "cargada") {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg bg-success-surface px-4 py-3 text-sm">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
        <p>
          <strong>
            Cargada en SIESA{quotation.uploaded_at ? ` el ${formatDateTime(quotation.uploaded_at)}` : ""}
            {quotation.uploaded_by ? ` por ${quotation.uploaded_by}` : ""}.
          </strong>{" "}
          {quotation.list_action === "creacion" ? `Lista ${target} creada${activation}.` : `Lista ${target} actualizada${activation}.`}
          {canManage && " Ya no se edita: para otros precios, arma una cotización nueva."}
        </p>
      </div>
    );
  }
  return null;
}

/*
 * Warnings the editor does not show. The shared list is said where it matters,
 * in the confirm dialog before anyone writes to it; several CO among the
 * branches were noise for the advisor, by business decision (2026-11-03); list
 * 1 is explained in the confirm dialog. "sin ventas" has its own empty state.
 */
const HIDDEN_WARNINGS = new Set(["lista_compartida", "co_distintos", "lista_general"]);

/**
 * The branches have several channels or lists and the highest one was taken (API #254): the advisor
 * checks the prices before sending them, so it shows while the quotation can still change.
 */
const MIXED_WARNINGS = new Set(["canales_distintos", "listas_distintas"]);

/** What the API found odd about the customer, in its words. */
function Warnings({ quotation }: { quotation: Quotation }) {
  const checkPrices = !isListKind(quotation.kind) && isEditableStatus(quotation.status);
  const mixedChannels = quotation.warnings.some((warning) => warning.code === "canales_distintos");
  const warnings = quotation.warnings
    .filter(
      (warning) =>
        !HIDDEN_WARNINGS.has(warning.code) &&
        (checkPrices || !MIXED_WARNINGS.has(warning.code)) &&
        !(warning.code === "sin_ventas" && quotation.lines.length === 0)
    )
    // The API asks to check the prices in the channels' text only.
    .map((warning) =>
      warning.code === "listas_distintas" && !mixedChannels
        ? { ...warning, label: `${warning.label}: valida los precios antes de enviarla` }
        : warning
    );
  if (warnings.length === 0) return null;
  return (
    <ul className="space-y-1 rounded-lg bg-warning-surface px-4 py-3 text-sm" aria-label="Avisos de la cotización">
      {warnings.map((warning) => (
        <li key={warning.code} className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{warning.label}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The autosave at a glance, first among the actions: a polite live region,
 * since a save is not urgent news. The problems (conflict, refusal, cells that
 * cannot be read) are spelled out by SaveStatus above the table.
 */
function AutosaveIndicator({ editor }: { editor: LineEditor }) {
  const look =
    editor.state === "saving"
      ? { icon: <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />, text: "Guardando…" }
      : editor.state === "conflict" || editor.state === "error" || editor.invalid.length > 0
        ? { icon: <AlertTriangle className="size-3.5 text-warning" aria-hidden="true" />, text: "Sin guardar" }
        : editor.unconfirmed.length > 0
          ? { icon: <Hourglass className="size-3.5" aria-hidden="true" />, text: "Precios por confirmar" }
        : editor.state === "waiting"
          ? { icon: <Hourglass className="size-3.5" aria-hidden="true" />, text: "Cambios por guardar" }
          : { icon: <Check className="size-3.5" aria-hidden="true" />, text: "Guardado" };
  return (
    <span
      aria-live="polite"
      title="Cada precio se guarda al confirmarlo con Enter; las cantidades, al dejar de escribir."
      className="inline-flex min-h-9 items-center gap-1.5 px-1 text-[13px] text-text-secondary"
    >
      {look.icon}
      <span>
        <span className="sr-only">Autoguardado: </span>
        {look.text}
      </span>
    </span>
  );
}

/**
 * What went wrong with the typed values, with what to do. Nothing when all is
 * well: the indicator in the header already says it.
 */
function SaveStatus({ editor }: { editor: LineEditor }) {
  if (editor.state === "conflict") {
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-lg bg-warning-surface px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            La cotización cambió desde otra pestaña o por otra persona, así que tus últimos cambios no se guardaron. Ya
            cargamos la versión actual; lo que escribiste sigue en la tabla.
          </span>
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={editor.discard} className="max-md:h-11">Descartar mis cambios</Button>
          <Button onClick={() => void editor.retry()} className="max-md:h-11">Guardar mis cambios</Button>
        </div>
      </div>
    );
  }
  // Prices typed and not saved yet show their margin in the cell; the header's indicator counts them.
  if (editor.state !== "error" && editor.invalid.length === 0) return null;
  return (
    <p role="alert" className="flex items-start gap-1.5 text-[13px] text-danger">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      {editor.state === "error" ? (
        <span>No se guardaron los últimos cambios: {editor.failure} Corrige el valor y se intentará de nuevo.</span>
      ) : (
        <span>
          {editor.invalid.length === 1
            ? `La ${editor.invalid[0].word === "precio" ? "celda de precio" : "cantidad"} de ${editor.invalid[0].sku} no se puede leer: ${editor.invalid[0].message}`
            : `${editor.invalid.length} celdas no se pueden leer (${editor.invalid.map((item) => item.sku).join(", ")}); se marcan en rojo.`}{" "}
          No se guarda hasta corregirlo.
        </span>
      )}
    </p>
  );
}

/**
 * «Cotizar con cantidades», on the quotation's panel: it changes the table (a quantity column)
 * as well as the offer, so it saves at once with `PATCH /offer`. Off while prices are still being
 * saved, so it never races the autosave for the version.
 */
function QuantitiesSwitch({ quotation, disabled }: { quotation: Quotation; disabled: boolean }) {
  const id = useId();
  const offer = useUpdateOffer(quotation.id);
  const toggle = (next: boolean) =>
    offer.mutate(
      { version: quotation.version, settings: { quote_quantities: next } },
      { onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }) }
    );
  return (
    <div className="flex min-h-9 items-center gap-1.5 max-md:min-h-11">
      <span id={`${id}-label`} className="text-sm font-medium">
        Cotizar con cantidades
      </span>
      <InfoPopover label="Qué hace «Cotizar con cantidades»" iconOnly>
        La tabla pide una cantidad por referencia, y el PDF y el Excel suman el total con el IVA de cada tarifa.
      </InfoPopover>
      <Switch
        className="ml-1"
        checked={quotation.quote_quantities}
        onCheckedChange={toggle}
        disabled={disabled || offer.isPending}
        aria-labelledby={`${id}-label`}
      />
    </div>
  );
}
