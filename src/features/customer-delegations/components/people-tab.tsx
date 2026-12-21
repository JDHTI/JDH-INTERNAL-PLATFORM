"use client";

import { useState } from "react";
import { CloudOff, Pencil, RefreshCw, UserPlus, UserRoundCheck, UserX, Users } from "lucide-react";

import Pager from "@/shared/components/pager";
import StatePanel from "@/shared/components/state-panel";
import TableSkeleton from "@/shared/components/table-skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { InfoPopover } from "@/shared/components/ui/info-popover";
import { SearchInput } from "@/shared/components/ui/search-input";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";

import { useClassifications, useClassifiedPeople } from "../hooks/use-customer-delegations";
import { PERSON_STATUS, customersSeen, formatCount, formatDay, formatRange, sellerLabel } from "../lib/format";
import { PEOPLE_PAGE_SIZE, type ClassifiedUser, type PeopleStatusFilter } from "../types/customer-delegations.types";
import AssignSellersDialog from "./assign-sellers-dialog";
import ClassifyDialog from "./classify-dialog";
import PersonDetailDialog from "./person-detail-dialog";
import RemoveClassificationDialog from "./remove-classification-dialog";

const STATUS_OPTIONS: { value: PeopleStatusFilter; label: string }[] = [
  { value: "vigente", label: "Vigentes" },
  { value: "vencido", label: "Vencidas" },
  { value: "todos", label: "Todas" },
];

const ALL_CLASSIFICATIONS = "";

/**
 * One row per classified person: their classification, which customers it opens, the dates and the
 * actions. A row opens the person's detail (assignments and history); the actions stop there.
 */
export default function PeopleTab({ canManage }: { canManage: boolean }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<PeopleStatusFilter>("vigente");
  const [classificationId, setClassificationId] = useState(ALL_CLASSIFICATIONS);
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(text.trim());
  const people = useClassifiedPeople({ q, status, classificationId, page });
  const classifications = useClassifications(true);

  const [classifying, setClassifying] = useState<ClassifiedUser | "new" | null>(null);
  const [assigning, setAssigning] = useState<ClassifiedUser | null>(null);
  const [removing, setRemoving] = useState<ClassifiedUser | null>(null);
  const [detail, setDetail] = useState<ClassifiedUser | null>(null);

  const filtered = q !== "" || status !== "vigente" || classificationId !== ALL_CLASSIFICATIONS;
  const clearFilters = () => {
    setText("");
    setStatus("vigente");
    setClassificationId(ALL_CLASSIFICATIONS);
    setPage(1);
  };
  const items = people.data?.items ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        {canManage && (
          <Button onClick={() => setClassifying("new")} className="max-md:h-11">
            <UserPlus aria-hidden="true" /> Clasificar persona
          </Button>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center md:ml-auto">
          <SearchInput
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPage(1);
            }}
            placeholder="Persona, vendedor o código"
            aria-label="Buscar por persona o vendedor"
            wrapperClassName="w-full sm:w-72"
          />
          <Dropdown
            className="sm:w-40"
            value={status}
            onValueChange={(value) => {
              setStatus(value as PeopleStatusFilter);
              setPage(1);
            }}
            options={STATUS_OPTIONS}
            aria-label="Filtrar por estado"
          />
          <Dropdown
            className="sm:w-56"
            value={classificationId}
            onValueChange={(value) => {
              setClassificationId(value);
              setPage(1);
            }}
            options={[
              { value: ALL_CLASSIFICATIONS, label: "Todas las clasificaciones" },
              ...(classifications.data ?? []).map((item) => ({
                value: item.id,
                label: item.is_active ? item.name : `${item.name} (inactiva)`,
              })),
            ]}
            aria-label="Filtrar por clasificación"
          />
        </div>
      </div>

      {people.isPending ? (
        <TableSkeleton rows={6} label="Cargando las personas clasificadas" />
      ) : people.isError ? (
        <StatePanel
          icon={CloudOff}
          tone="danger"
          title="No se pudieron cargar las personas clasificadas"
          action={
            <Button variant="outline" onClick={() => void people.refetch()}>
              <RefreshCw aria-hidden="true" /> Reintentar
            </Button>
          }
        >
          {errorMessage(people.error)}
        </StatePanel>
      ) : items.length === 0 ? (
        filtered ? (
          <StatePanel
            icon={Users}
            title="Ninguna persona coincide con los filtros"
            action={
              <Button variant="outline" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <StatePanel
            icon={Users}
            title="Aún no hay personas clasificadas"
            action={
              canManage ? (
                <Button onClick={() => setClassifying("new")}>
                  <UserPlus aria-hidden="true" /> Clasificar persona
                </Button>
              ) : undefined
            }
          >
            Clasifica a un supernumerario, una asesora del call center o un reemplazo para que vea los clientes de otros
            vendedores en el cotizador.
          </StatePanel>
        )
      ) : (
        <div className="space-y-3">
          <p role="status" className="sr-only">
            {formatCount(people.data.total)} {people.data.total === 1 ? "persona" : "personas"}
          </p>
          {/* Phones: person, classification and status per card; the rest is in the detail (DESIGN.md §10). */}
          <ul className="space-y-2 md:hidden">
            {items.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                canManage={canManage}
                onOpen={() => setDetail(person)}
                onEdit={() => setClassifying(person)}
                onAssign={() => setAssigning(person)}
                onRemove={() => setRemoving(person)}
              />
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <caption className="sr-only">Personas clasificadas</caption>
              <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                <tr>
                  <th scope="col" className="px-3 py-2">Persona</th>
                  <th scope="col" className="px-3 py-2">Clasificación</th>
                  <th scope="col" className="px-3 py-2">Clientes que ve</th>
                  <th scope="col" className="px-3 py-2 text-right">Vigencia</th>
                  <th scope="col" className="px-3 py-2">Estado</th>
                  {canManage && (
                    <th scope="col" className="w-[120px] px-3 py-2">
                      <span className="sr-only">Acciones</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((person) => (
                  <PersonRow
                    key={person.id}
                    person={person}
                    canManage={canManage}
                    onOpen={() => setDetail(person)}
                    onEdit={() => setClassifying(person)}
                    onAssign={() => setAssigning(person)}
                    onRemove={() => setRemoving(person)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} size={PEOPLE_PAGE_SIZE} total={people.data.total} count={items.length} onPageChange={setPage} />
        </div>
      )}

      <ClassifyDialog target={classifying} onClose={() => setClassifying(null)} />
      <AssignSellersDialog person={assigning} onClose={() => setAssigning(null)} />
      <RemoveClassificationDialog person={removing} onClose={() => setRemoving(null)} />
      {/* The row's latest copy, so the card follows a change made from the detail itself. */}
      <PersonDetailDialog
        person={detail ? (items.find((item) => item.id === detail.id) ?? detail) : null}
        canManage={canManage}
        onClose={() => setDetail(null)}
      />
    </div>
  );
}

function PersonRow({
  person,
  canManage,
  onOpen,
  onEdit,
  onAssign,
  onRemove,
}: {
  person: ClassifiedUser;
  canManage: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onAssign: () => void;
  onRemove: () => void;
}) {
  const state = PERSON_STATUS[person.status];
  const name = person.user.name || person.user.email;
  return (
    <tr onClick={onOpen} className="cursor-pointer transition-colors duration-150 hover:bg-primary-subtle">
      <td className="max-w-72 px-3 py-2">
        {/* The name is the keyboard's way into the detail; the row click is the mouse's. */}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          className="block max-w-full truncate rounded-sm text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          title={`Ver el detalle de ${name}`}
        >
          {name}
        </button>
        <span className="block truncate text-xs text-text-secondary">{person.user.email}</span>
        {(!person.user.is_active || !person.has_quoter_access) && (
          <span className="mt-1 flex flex-wrap gap-1">
            {!person.user.is_active && <Badge tone="danger">Inactiva</Badge>}
            {!person.has_quoter_access && (
              <Badge tone="warning" title="Ningún rol suyo le da el Cotizador ni Actualización de listas">
                Sin cotizador
              </Badge>
            )}
          </span>
        )}
      </td>
      <td className="px-3 py-2">{person.classification.name}</td>
      <td className="min-w-56 px-3 py-2" onClick={(event) => event.stopPropagation()}>
        <CustomersSeen person={person} />
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
        {person.valid_until ? (
          `${formatDay(person.valid_from)} – ${formatDay(person.valid_until)}`
        ) : (
          <span title={formatRange(person.valid_from, null)}>
            Desde {formatDay(person.valid_from)}
            <span className="block text-xs text-text-secondary">Sin fecha de fin</span>
          </span>
        )}
      </td>
      <td className="px-3 py-2">
        <Badge tone={state.tone}>{state.label}</Badge>
      </td>
      {canManage && (
        <td className="whitespace-nowrap px-2 py-1.5 text-right" onClick={(event) => event.stopPropagation()}>
          <PersonActions name={name} onAssign={onAssign} onEdit={onEdit} onRemove={onRemove} />
        </td>
      )}
    </tr>
  );
}

function PersonActions({ name, onAssign, onEdit, onRemove }: { name: string; onAssign: () => void; onEdit: () => void; onRemove: () => void }) {
  return (
    <span className="inline-flex gap-1">
      <Button variant="ghost" size="icon-sm" onClick={onAssign} aria-label={`Asignar vendedores a ${name}`} title="Asignar vendedores" className="max-md:size-11">
        <UserRoundCheck aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Cambiar la clasificación de ${name}`} title="Cambiar la clasificación" className="max-md:size-11">
        <Pencil aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Quitar la clasificación de ${name}`} title="Quitar la clasificación" className="max-md:size-11">
        <UserX aria-hidden="true" />
      </Button>
    </span>
  );
}

function PersonCard({
  person,
  canManage,
  onOpen,
  onEdit,
  onAssign,
  onRemove,
}: {
  person: ClassifiedUser;
  canManage: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onAssign: () => void;
  onRemove: () => void;
}) {
  const state = PERSON_STATUS[person.status];
  const name = person.user.name || person.user.email;
  return (
    <li className="space-y-2 rounded-lg border border-border bg-surface p-3">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full space-y-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="block truncate font-medium">{name}</span>
        <span className="block truncate text-xs text-text-secondary">{person.user.email}</span>
        <span className="block text-sm">
          {person.classification.name} · {customersSeen(person)}
        </span>
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={state.tone}>{state.label}</Badge>
        {!person.user.is_active && <Badge tone="danger">Inactiva</Badge>}
        {!person.has_quoter_access && <Badge tone="warning">Sin cotizador</Badge>}
        {canManage && (
          <span className="ml-auto">
            <PersonActions name={name} onAssign={onAssign} onEdit={onEdit} onRemove={onRemove} />
          </span>
        )}
      </div>
    </li>
  );
}

/** «Todos los clientes en el cotizador», one seller by name, or several with the list on hover, focus or tap. */
function CustomersSeen({ person }: { person: ClassifiedUser }) {
  const sellers = person.active_sellers;
  const label = customersSeen(person);
  if (person.classification.access_level === "all") {
    return (
      <span>
        {label}
        {sellers.length > 0 && (
          <span className="block text-xs text-text-secondary">
            En listas: {sellers.length === 1 ? sellerLabel(sellers[0]) : `${formatCount(sellers.length)} vendedores`}
          </span>
        )}
      </span>
    );
  }
  if (sellers.length < 2) return <span className={sellers.length === 0 ? "text-text-secondary" : undefined}>{label}</span>;
  return (
    <InfoPopover label={label} title="Vendedores asignados" className="text-sm text-text-primary">
      <ul className="space-y-1.5">
        {sellers.map((seller) => (
          <li key={seller.id}>
            <span className="block font-medium">{sellerLabel(seller)}</span>
            <span className="block text-xs text-text-secondary">
              {[seller.seller_team, `hasta ${formatDay(seller.valid_until)}`].filter(Boolean).join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </InfoPopover>
  );
}
