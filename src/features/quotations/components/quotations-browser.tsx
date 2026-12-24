"use client";

import { useState } from "react";
import Link from "next/link";
import { Calculator, CheckCircle2, FileX2, ListRestart, Plus, Search } from "lucide-react";

import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Input } from "@/shared/components/ui/input";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";
import { useSession } from "@/features/session/hooks/use-session";

import { useQuotationPermissions, useQuotations } from "../hooks/use-quotations";
import { KIND_COPY, useQuotationKind } from "../lib/kind";
import { LIST_STATUSES, STATUS_LABELS, formatCount, formatDateTime } from "../lib/format";
import { goesToAnotherList } from "../lib/target-list";
import { type QuotationStatus, type QuotationSummary, isListKind } from "../types/quotations.types";
import { CustomerFollowUp, DeletionNotice, QuotationStatusBadge } from "./quotation-badges";
import NewListUpdateDialog from "./new-list-update-dialog";
import NewQuotationDialog from "./new-quotation-dialog";
import { QuotationLoadError } from "./quotations-gate";
import { ToggleChip } from "@/shared/components/ui/toggle-chip";

const PAGE_SIZE = 20;

/** A list update never goes to a customer, so its filter keeps to its own four states. */
const statusFilters = (isList: boolean): { value: QuotationStatus | ""; label: string }[] => [
  { value: "", label: "Todos los estados" },
  ...(Object.entries(STATUS_LABELS) as [QuotationStatus, string][])
    .filter(([value]) => !isList || LIST_STATUSES.includes(value))
    .map(([value, label]) => ({ value, label })),
];

/**
 * Saved quotations, newest first. Each person sees the ones they created; only
 * whoever validates (BI, admins) or reads a team's (`can_see_team`: Comercial's
 * coordinators and directors, Call Center's leader) chooses between theirs and
 * the others: «Mi equipo» for a coordinator's salespeople (`team_scope`
 * "assigned"), «Todas» for the rest. A salesperson keeps to their own.
 */
export default function QuotationsBrowser({ basePath }: { basePath: string }) {
  // The gate around this screen has already loaded the permissions.
  const permissions = useQuotationPermissions().data;
  const kind = useQuotationKind();
  // A list update has a status of its own, like a quotation: it goes to validation whole.
  const isList = isListKind(kind);
  const copy = KIND_COPY[kind];
  const canManage = permissions?.can_manage === true;
  const canValidate = permissions?.can_validate === true;
  // The API decides whose they are with `mine`; a leader's «Todas» is their team's.
  const seesAll = canValidate || permissions?.can_see_team === true;
  // A coordinator's (or a Call Center leader's) «everyone» is their team, and says so.
  const teamLabel = permissions?.team_scope === "assigned" && !canValidate ? "Mi equipo" : "Todas";
  const [mine, setMine] = useState(!seesAll);
  // Everyone opens on every status, Comercial and BI alike (decided 2026-11-09); the pending ones are one pick away.
  const [status, setStatus] = useState<QuotationStatus | "">("");
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const q = useDebouncedValue(text.trim());

  const quotations = useQuotations({ kind, mine, status, q, page, size: PAGE_SIZE });
  const result = quotations.data;
  const items = result?.items ?? [];
  const filtered = status !== "" || q !== "";
  // «Mis cotizaciones» of a salesperson also holds what a replacement made for their customers
  // (customer delegations), so who made each row shows whenever one is someone else's.
  const email = useSession().data?.email.toLowerCase();
  const othersInRows = email !== undefined && items.some((item) => item.created_by.toLowerCase() !== email);
  const showAuthor = !mine || othersInRows;
  // Whose customer each row is matters once the rows are someone else's, or the person covers other sellers.
  const showSeller = showAuthor || (permissions?.delegated_sellers?.length ?? 0) > 0;

  const reset = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const clearFilters = () => reset(() => {
    setStatus("");
    setText("");
  });

  return (
    <div className="space-y-4">
      {isList ? (
        <NewListUpdateDialog basePath={basePath} open={creating} onOpenChange={setCreating} />
      ) : (
        <NewQuotationDialog basePath={basePath} open={creating} onOpenChange={setCreating} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* The one action, alone on the left; the filters keep to the right. */}
        {canManage && (
          <Button onClick={() => setCreating(true)} className="w-full sm:w-auto max-md:h-11">
            <Plus aria-hidden="true" /> {copy.create}
          </Button>
        )}
        <div className="flex w-full flex-col gap-3 sm:ml-auto sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {canManage && seesAll && (
            <div role="group" aria-label="De quién" className="flex gap-2">
              <ToggleChip active={mine} onClick={() => reset(() => setMine(true))}>
                {isList ? "Mis actualizaciones" : "Mis cotizaciones"}
              </ToggleChip>
              <ToggleChip active={!mine} onClick={() => reset(() => setMine(false))}>
                {teamLabel}
              </ToggleChip>
            </div>
          )}
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
            <Input
              type="search"
              value={text}
              onChange={(event) => reset(() => setText(event.target.value))}
              placeholder={isList ? "Lista, cliente o NIT" : "Cliente o NIT"}
              aria-label={isList ? "Buscar actualizaciones por lista, cliente o NIT" : "Buscar cotizaciones por cliente o NIT"}
              className="pl-9 max-md:h-11"
            />
          </div>
          <Dropdown
            aria-label="Filtrar por estado"
            options={statusFilters(isList)}
            value={status}
            onValueChange={(next) => reset(() => setStatus(next as QuotationStatus | ""))}
            className="w-full sm:w-56"
          />
        </div>
      </div>

      {quotations.isPending ? (
        <TableSkeleton rows={6} label={isList ? "Cargando actualizaciones" : "Cargando cotizaciones"} />
      ) : quotations.isError && !result ? (
        <QuotationLoadError error={quotations.error} onRetry={() => void quotations.refetch()} subject={copy.many} />
      ) : items.length === 0 && isList ? (
        <ListUpdatesEmpty
          filtered={filtered}
          pendingFilter={canValidate && !mine && status === "pendiente_validacion" && q === ""}
          canManage={canManage}
          mine={mine}
          onClear={clearFilters}
          onCreate={() => setCreating(true)}
        />
      ) : items.length === 0 ? (
        canValidate && !mine && status === "pendiente_validacion" && q === "" ? (
          <StatePanel
            icon={CheckCircle2}
            title="No hay cotizaciones por validar"
            action={<Button variant="outline" onClick={clearFilters}>Ver todas las cotizaciones</Button>}
          >
            Cuando un asesor confirme una lista de precios, aparecerá aquí para que la valides o la devuelvas.
          </StatePanel>
        ) : filtered ? (
          <StatePanel
            icon={FileX2}
            title="Ninguna cotización coincide con la búsqueda"
            action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>}
          >
            Prueba con el NIT completo o quita el filtro de estado.
          </StatePanel>
        ) : !canManage ? (
          <StatePanel icon={Calculator} title="Aún no hay cotizaciones">
            Las arma el área Comercial; las que confirmen aparecerán aquí para validarlas.
          </StatePanel>
        ) : (
          <StatePanel
            icon={Calculator}
            title={mine ? "Aún no tienes cotizaciones" : "Aún no hay cotizaciones"}
            action={
              <Button variant="outline" onClick={() => setCreating(true)} className="max-md:h-11">
                <Plus aria-hidden="true" /> Cotizar un cliente
              </Button>
            }
          >
            Elige un cliente y una ventana de 6 o 12 meses: la cotización parte del último precio que pagó cada
            referencia y lo cruza con el costo, el margen objetivo y los apoyos vigentes.
          </StatePanel>
        )
      ) : (
        <div className={cn("space-y-3", quotations.isPlaceholderData && "opacity-60")}>
          <QuotationCards items={items} basePath={basePath} showAuthor={showAuthor} showSeller={showSeller} isList={isList} />
          <QuotationTable items={items} basePath={basePath} showAuthor={showAuthor} showSeller={showSeller} isList={isList} />
          {result && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-text-secondary">
                {formatCount(result.total)}{" "}
                {isList ? (result.total === 1 ? "actualización" : "actualizaciones") : result.total === 1 ? "cotización" : "cotizaciones"}
              </span>
              <Pager page={result.page} size={result.size} total={result.total} count={items.length} onPageChange={setPage} />
            </div>
          )}
          {quotations.isError && (
            <p role="alert" className="text-sm text-danger">{errorMessage(quotations.error)}</p>
          )}
        </div>
      )}
    </div>
  );
}


export function QuotationTable({
  items,
  basePath,
  showAuthor,
  showSeller = showAuthor,
  isList,
}: {
  items: QuotationSummary[];
  basePath: string;
  showAuthor: boolean;
  /** «Vendedor del cliente»: with other people's quotations, or for someone who covers other sellers. */
  showSeller?: boolean;
  isList: boolean;
}) {
  return (
    <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
      <table className="w-full min-w-max text-left text-sm">
        <caption className="sr-only">{isList ? "Actualizaciones de listas" : "Cotizaciones"}</caption>
        <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
          <tr>
            <th scope="col" className="px-3 py-2">{isList ? "Lista" : "Cliente"}</th>
            <th scope="col" className="hidden px-3 py-2 xl:table-cell">Canal</th>
            {!isList && <th scope="col" className="px-3 py-2">Lista</th>}
            {!isList && <th scope="col" className="hidden px-3 py-2 text-right xl:table-cell">Ventana</th>}
            <th scope="col" className="px-3 py-2">Estado</th>
            <th scope="col" className="px-3 py-2 text-right">Referencias</th>
            <th scope="col" className="px-3 py-2 text-right">Cambiadas</th>
            <th scope="col" className="px-3 py-2 text-right">No cumplen</th>
            <th
              scope="col"
              className="px-3 py-2 text-right"
              title={`Referencias cuyo ${isList ? "precio actual" : "último precio"} deja el margen bajo el objetivo, contando el apoyo`}
            >
              Bajo objetivo
            </th>
            {showSeller && <th scope="col" className="px-3 py-2">Vendedor del cliente</th>}
            {showAuthor && <th scope="col" className="px-3 py-2">Creada por</th>}
            <th scope="col" className="px-3 py-2">Actualizada</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            // The customer's link stretches over the whole row (`after:inset-0`): a click anywhere
            // opens the quotation, and keyboard and screen readers still meet one link per row.
            <tr key={item.id} className="relative h-10 cursor-pointer hover:bg-primary-subtle">
              <td className="max-w-80 px-3 py-2">
                <Link
                  href={`${basePath}/${item.id}`}
                  aria-label={
                    isList ? `Abrir la actualización de la lista ${item.price_list_id}` : `Abrir la cotización de ${item.customer_name}`
                  }
                  className={cn(
                    "block truncate font-medium outline-none",
                    "after:absolute after:inset-0 after:content-['']",
                    "focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                  )}
                >
                  {titleOf(item)}
                </Link>
                <CustomerSubline item={item} />
              </td>
              <td className="hidden px-3 py-2 xl:table-cell">{item.channel ?? "—"}</td>
              {!isList && (
                <td className="px-3 py-2">
                  <ListTarget item={item} />
                </td>
              )}
              {!isList && <td className="hidden px-3 py-2 text-right tabular-nums xl:table-cell">{item.window_months} meses</td>}
              <td className="px-3 py-2">
                <QuotationStatusBadge status={item.status} label={item.status_label} />
                {item.deleted_on && (
                  <span className="mt-0.5 block">
                    <DeletionNotice deletedOn={item.deleted_on} inline />
                  </span>
                )}
                <span className="mt-0.5 block">
                  <CustomerFollowUp item={item} />
                </span>
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{formatCount(item.line_count)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatCount(item.changed_count)}</td>
              <td className={cn("px-3 py-2 text-right tabular-nums", item.below_rule_count > 0 && "font-semibold text-danger")}>
                {formatCount(item.below_rule_count)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{formatCount(item.below_target_count)}</td>
              {showSeller && (
                <td className="max-w-56 px-3 py-2">
                  <SellerCell item={item} />
                </td>
              )}
              {showAuthor && <td className="px-3 py-2">{item.created_by}</td>}
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatDateTime(item.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The customer's salesperson in SIESA; a temporary customer or a list has none. */
function SellerCell({ item }: { item: QuotationSummary }) {
  if (!item.salesperson_name && !item.salesperson_code) return <span className="text-text-secondary">Sin vendedor</span>;
  return (
    <>
      <span className="block truncate">{item.salesperson_name ?? "Sin nombre"}</span>
      {item.salesperson_code && <span className="block font-mono text-xs text-text-secondary">{item.salesperson_code}</span>}
    </>
  );
}

/** What names a row: the customer, or for a list update the list. */
function titleOf(item: QuotationSummary): string {
  if (!isListKind(item.kind)) return item.customer_name;
  return item.price_list_name ?? `Lista ${item.price_list_id}`;
}

/**
 * Under the name: the customer's NIT, that it is a temporary customer not yet
 * in SIESA, or for a list update the list's code and where it started.
 */
function CustomerSubline({ item }: { item: QuotationSummary }) {
  if (isListKind(item.kind)) {
    return (
      <span className="block truncate text-[13px] text-text-secondary">
        <span className="font-mono">Lista {item.price_list_id}</span>
        {item.source === "cliente" && (
          <>
            {" · desde "}
            {item.customer_name} (<span className="font-mono">NIT {item.customer_nit}</span>)
          </>
        )}
      </span>
    );
  }
  if (item.is_temporary_customer) {
    return (
      <span className="flex items-center gap-1.5 text-[13px] text-text-secondary">
        <Badge tone="warning" className="px-1.5 py-0 text-xs">Temporal</Badge>
        {item.customer_nit ? <span className="font-mono">NIT {item.customer_nit}</span> : "Sin NIT"}
      </span>
    );
  }
  if (item.business_group) {
    return (
      <span className="block text-[13px] text-text-secondary">
        Grupo empresarial{item.group_customers ? ` · ${formatCount(item.group_customers)} ${item.group_customers === 1 ? "cliente" : "clientes"}` : ""}
      </span>
    );
  }
  return (
    <span className="block text-[13px] text-text-secondary">
      <span className="font-mono">NIT {item.customer_nit}</span>
      {item.customer_branch_id && (
        <>
          {" · "}
          <span className="font-mono">Sucursal {item.customer_branch_id}</span>
        </>
      )}
    </span>
  );
}

/**
 * The list it was quoted with, and once confirmed where the prices go: that one (update),
 * another of the customer's that the advisor chose, or a new list with its own code.
 */
function ListTarget({ item }: { item: QuotationSummary }) {
  return (
    <>
      <span className="block font-mono text-[13px]">
        {item.price_list_id ?? "—"}
        {goesToAnotherList(item) && (
          <>
            <span aria-hidden="true" className="font-sans text-text-secondary"> → </span>
            <span className="sr-only">{item.list_action === "creacion" ? ", lista nueva " : ", se actualiza la "}</span>
            {item.export_price_list_id}
          </>
        )}
      </span>
      {item.status !== "borrador" && item.list_action_label && (
        <span className="block text-xs text-text-secondary">{item.list_action_label}</span>
      )}
    </>
  );
}

/** Nothing to list in the list updates module, and what to do about it. */
function ListUpdatesEmpty({
  filtered,
  pendingFilter,
  canManage,
  mine,
  onClear,
  onCreate,
}: {
  filtered: boolean;
  pendingFilter: boolean;
  canManage: boolean;
  mine: boolean;
  onClear: () => void;
  onCreate: () => void;
}) {
  if (pendingFilter) {
    return (
      <StatePanel
        icon={CheckCircle2}
        title="No hay actualizaciones por validar"
        action={<Button variant="outline" onClick={onClear}>Ver todas las actualizaciones</Button>}
      >
        Cuando alguien envíe una actualización a validación, aparecerá aquí para que la valides o la devuelvas.
      </StatePanel>
    );
  }
  if (filtered) {
    return (
      <StatePanel icon={FileX2} title="Ninguna actualización coincide con la búsqueda" action={<Button variant="outline" onClick={onClear}>Limpiar filtros</Button>}>
        Prueba con el código de la lista o el NIT completo.
      </StatePanel>
    );
  }
  if (!canManage) {
    return (
      <StatePanel icon={ListRestart} title="Aún no hay actualizaciones de listas">
        Las que se armen aparecerán aquí para validar sus ítems.
      </StatePanel>
    );
  }
  return (
    <StatePanel
      icon={ListRestart}
      title={mine ? "Aún no tienes actualizaciones" : "Aún no hay actualizaciones"}
      action={
        <Button variant="outline" onClick={onCreate} className="max-md:h-11">
          <Plus aria-hidden="true" /> Actualizar una lista
        </Button>
      }
    >
      Elige una lista de precios por su código o su nombre, o un cliente para tomar la suya: cada referencia parte del
      precio vigente en la lista y lo cruza con el costo, el margen objetivo y los apoyos de sus clientes.
    </StatePanel>
  );
}

/** Phones: customer, status and the one number that needs action (DESIGN.md §10). */
export function QuotationCards({
  items,
  basePath,
  showAuthor,
  showSeller = showAuthor,
}: {
  items: QuotationSummary[];
  basePath: string;
  showAuthor: boolean;
  showSeller?: boolean;
  /** Same card for both: a list update shows its status too. */
  isList?: boolean;
}) {
  return (
    <ul className="space-y-2 md:hidden">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`${basePath}/${item.id}`}
            className="block space-y-2 rounded-lg border border-border bg-surface p-3 hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="block min-w-0">
              <span className="block truncate font-medium">{titleOf(item)}</span>
              <CustomerSubline item={item} />
              {showSeller && item.salesperson_name && (
                <span className="block truncate text-xs text-text-secondary">
                  Vendedor del cliente: {item.salesperson_name}
                  {item.salesperson_code && ` (${item.salesperson_code})`}
                </span>
              )}
              {showAuthor && <span className="block truncate text-xs text-text-secondary">Creada por {item.created_by}</span>}
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <QuotationStatusBadge status={item.status} label={item.status_label} />
              <span className="tabular-nums">
                {formatCount(item.changed_count)} de {formatCount(item.line_count)} cambiadas
              </span>
              {item.below_rule_count > 0 && (
                <span className="font-semibold tabular-nums text-danger">{formatCount(item.below_rule_count)} no cumplen la regla</span>
              )}
              <DeletionNotice deletedOn={item.deleted_on} inline />
              <CustomerFollowUp item={item} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
