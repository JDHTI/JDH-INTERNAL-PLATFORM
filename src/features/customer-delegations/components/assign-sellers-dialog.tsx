"use client";

import { useId, useState } from "react";
import { Loader2, UserRoundCheck, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Dialog, DialogBody, DialogError, DialogPinnedFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { SearchInput } from "@/shared/components/ui/search-input";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useDelegateSellers, useSellerSearch } from "../hooks/use-customer-delegations";
import { assignmentSummary, formatCount, formatDay, todayIso } from "../lib/format";
import { MAX_SELLERS_PER_ASSIGNMENT, type ClassifiedUser, type SellerOption } from "../types/customer-delegations.types";

/**
 * Gives a classified person the customers of one or more salespeople between two dates. The
 * search says each seller's team and who else covers them, and a sentence before saving says
 * what will happen.
 */
export default function AssignSellersDialog({ person, onClose }: { person: ClassifiedUser | null; onClose: () => void }) {
  const save = useDelegateSellers();
  return (
    <Dialog
      open={person !== null}
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      isForm
      pinned
      title={person ? `Asignar vendedores a ${person.user.name || person.user.email}` : "Asignar vendedores"}
    >
      {person && <AssignForm key={person.id} person={person} save={save} onDone={onClose} />}
    </Dialog>
  );
}

function AssignForm({
  person,
  save,
  onDone,
}: {
  person: ClassifiedUser;
  save: ReturnType<typeof useDelegateSellers>;
  onDone: () => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim());
  const sellers = useSellerSearch(q, true);
  const [chosen, setChosen] = useState<SellerOption[]>([]);
  const [from, setFrom] = useState(todayIso());
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"sellers" | "from" | "until", string>>>({});
  const [error, setError] = useState<string | null>(null);
  const personName = person.user.name || person.user.email;
  const results = sellers.data?.items ?? [];
  const isChosen = (code: string) => chosen.some((seller) => seller.code === code);

  const toggle = (seller: SellerOption) => {
    setChosen((current) =>
      current.some((item) => item.code === seller.code) ? current.filter((item) => item.code !== seller.code) : [...current, seller]
    );
    if (errors.sellers) setErrors((state) => ({ ...state, sellers: undefined }));
  };

  const ready = chosen.length > 0 && from !== "" && until !== "" && until >= from;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const found: typeof errors = {};
    if (chosen.length === 0) found.sellers = "Elige al menos un vendedor.";
    else if (chosen.length > MAX_SELLERS_PER_ASSIGNMENT) found.sellers = `Se pueden asignar hasta ${MAX_SELLERS_PER_ASSIGNMENT} vendedores a la vez.`;
    if (!from) found.from = "Escribe desde cuándo.";
    if (!until) found.until = "Escribe hasta cuándo: la asignación siempre tiene fecha de fin.";
    else if (from && until < from) found.until = "La fecha de fin no puede ser anterior a la de inicio.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(
      {
        userId: person.user.id,
        input: { seller_codes: chosen.map((seller) => seller.code), valid_from: from, valid_until: until, reason: reason.trim() || null },
      },
      {
        onSuccess: (created) => {
          toast.success(
            created.length === 1
              ? `${personName} ya tiene asignado a ${created[0].seller_name}.`
              : `${personName} ya tiene asignados ${formatCount(created.length)} vendedores.`
          );
          onDone();
        },
        onError: (failure) => setError(errorMessage(failure)),
      }
    );
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
          <div className="space-y-2">
            <label htmlFor={`${id}-search`} className="block text-[13px] font-medium">
              Vendedores
            </label>
            {chosen.length > 0 && (
              <ul aria-label="Vendedores elegidos" className="flex flex-wrap gap-1.5">
                {chosen.map((seller) => (
                  <li key={seller.code} className="inline-flex items-center gap-1 rounded-sm bg-canvas-subtle py-0.5 pr-0.5 pl-2 text-[13px]">
                    <span>
                      {seller.name} <span className="font-mono text-xs text-text-secondary">{seller.code}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggle(seller)}
                      aria-label={`Quitar a ${seller.name}`}
                      className="flex size-6 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:size-9"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <SearchInput
              id={`${id}-search`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Código o nombre del vendedor"
              aria-describedby={errors.sellers ? `${id}-sellers-error` : undefined}
              aria-invalid={errors.sellers ? true : undefined}
            />
            {errors.sellers && (
              <p id={`${id}-sellers-error`} className="text-[13px] text-danger">
                {errors.sellers}
              </p>
            )}
            <div className="max-h-64 overflow-y-auto rounded-md border border-border [scrollbar-width:thin]" aria-busy={sellers.isFetching}>
              {sellers.isPending ? (
                <p className="px-3 py-6 text-center text-sm text-text-secondary">Buscando vendedores…</p>
              ) : sellers.isError ? (
                <p role="alert" className="px-3 py-4 text-sm text-danger">
                  {errorMessage(sellers.error)}
                </p>
              ) : results.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-text-secondary">
                  {q ? `Ningún vendedor activo coincide con «${q}».` : "No hay vendedores activos."}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {results.map((seller) => (
                    <SellerChoice key={seller.code} seller={seller} checked={isChosen(seller.code)} onToggle={() => toggle(seller)} />
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Desde" htmlFor={`${id}-from`} error={errors.from}>
              <DatePicker id={`${id}-from`} value={from} onChange={setFrom} aria-invalid={errors.from ? true : undefined} />
            </Field>
            <Field label="Hasta" htmlFor={`${id}-until`} hint="Incluido: el acceso termina al día siguiente." error={errors.until}>
              <DatePicker
                id={`${id}-until`}
                value={until}
                onChange={(value) => {
                  setUntil(value);
                  if (errors.until) setErrors((state) => ({ ...state, until: undefined }));
                }}
                min={from || undefined}
                aria-invalid={errors.until ? true : undefined}
              />
            </Field>
          </div>

          <Field label="Motivo" htmlFor={`${id}-reason`} optional>
            <Textarea
              id={`${id}-reason`}
              rows={2}
              maxLength={300}
              placeholder="Vacaciones de Juan Pérez"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>

          {ready && (
            <p className="rounded-md border border-border bg-canvas-subtle px-3 py-2 text-[13px]" aria-live="polite">
              {assignmentSummary({ personName, sellers: chosen, from, until })}
            </p>
          )}
        </fieldset>
        <DialogError message={error} />
      </DialogBody>
      <DialogPinnedFooter>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <UserRoundCheck aria-hidden="true" />}
          {chosen.length > 1 ? `Asignar ${formatCount(chosen.length)} vendedores` : "Asignar vendedor"}
        </Button>
      </DialogPinnedFooter>
    </form>
  );
}

function SellerChoice({ seller, checked, onToggle }: { seller: SellerOption; checked: boolean; onToggle: () => void }) {
  const inputId = useId();
  const team = [seller.team, seller.coordinator_name && `Coordinador: ${seller.coordinator_name}`].filter(Boolean).join(" · ");
  return (
    <li>
      <label
        htmlFor={inputId}
        className={cn("flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-canvas-subtle max-md:min-h-11", checked && "bg-primary-subtle")}
      >
        <input id={inputId} type="checkbox" checked={checked} onChange={onToggle} className="mt-1 size-4 shrink-0 accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {seller.name} <span className="font-mono text-xs font-normal text-text-secondary">{seller.code}</span>
          </span>
          {team && <span className="block text-xs text-text-secondary">{team}</span>}
          {seller.delegates.length > 0 && (
            <span className="block text-xs text-warning">
              También lo tiene{" "}
              {seller.delegates.map((delegate) => `${delegate.user_name} (hasta ${formatDay(delegate.valid_until)})`).join(", ")}
            </span>
          )}
        </span>
      </label>
    </li>
  );
}
