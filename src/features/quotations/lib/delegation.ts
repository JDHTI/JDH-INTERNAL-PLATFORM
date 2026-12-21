import type { DelegatedSeller } from "../types/quotations.types";
import { formatDay } from "./format";

/**
 * Whose the «Clientes delegados» are and until when: «Clientes de Juan Pérez (0123) hasta el
 * 10 ene 2027», or one seller per clause when there are several.
 */
export function delegatedSellersText(sellers: DelegatedSeller[]): string {
  const parts = sellers.map((seller) => `${seller.name} (${seller.code}) hasta el ${formatDay(seller.valid_until)}`);
  return `Clientes de ${parts.join("; de ")}.`;
}

/** «Juan Pérez (0123)», or several joined: the owners a delegated quotation was made for. */
export function delegatedFromText(owners: { code: string; name: string }[]): string {
  return owners.map((owner) => `${owner.name} (${owner.code})`).join(", ");
}
