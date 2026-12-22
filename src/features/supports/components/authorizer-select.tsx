"use client";

import { Dropdown } from "@/shared/components/ui/dropdown";
import { Input } from "@/shared/components/ui/input";

import { useRequestApprovers } from "../hooks/use-internal-requests";

/** The API's limit for `authorized_by`. */
const MAX_LENGTH = 200;

/** The directors a margin request may go to, once each: the same person can lead two teams. */
export function useAuthorizerNames() {
  const query = useRequestApprovers(null);
  const people = new Map<string, string>();
  for (const { name, role, team } of query.data?.items ?? []) {
    if (!people.has(name)) people.set(name, [name, role, team].filter(Boolean).join(" · "));
  }
  return { query, people };
}

/**
 * Who authorized a JDH exception written by hand (API #245): optional, never preselected, and
 * saved as the person's name. If the list cannot be read the name is typed, so the form can
 * always be saved. A stored value the list does not have (old emails and names) still shows.
 */
export default function AuthorizerSelect({
  value,
  onChange,
  ...control
}: {
  value: string;
  onChange: (name: string) => void;
  id: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const { query, people } = useAuthorizerNames();
  if (query.isError) {
    return <Input {...control} value={value} maxLength={MAX_LENGTH} onChange={(event) => onChange(event.target.value)} />;
  }
  return (
    <Dropdown
      {...control}
      value={value}
      onValueChange={onChange}
      clearable
      clearLabel="Quitar quién autoriza"
      placeholder={query.isPending ? "Cargando…" : "Sin definir"}
      searchable
      searchPlaceholder="Buscar por nombre o equipo"
      emptyMessage="Nadie coincide."
      options={[
        ...[...people].map(([name, label]) => ({ value: name, label })),
        ...(value && !people.has(value) ? [{ value, label: value }] : []),
      ]}
    />
  );
}
