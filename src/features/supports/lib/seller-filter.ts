import type { SupportSalesperson } from "../types/support.types";

/** The master's seller filters, one value each; empty is «all». */
export interface SellerFilter {
  regional: string;
  team: string;
  /** The salesperson's code. */
  code: string;
}

export const NO_SELLER_FILTER: SellerFilter = { regional: "", team: "", code: "" };

export const hasSellerFilter = ({ regional, team, code }: SellerFilter) => regional !== "" || team !== "" || code !== "";

const distinct = (values: (string | null)[]) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "es"));

const inRegional = (people: SupportSalesperson[], regional: string) =>
  regional === "" ? people : people.filter((person) => person.regional === regional);

const inTeam = (people: SupportSalesperson[], team: string) => (team === "" ? people : people.filter((person) => person.team === team));

/** What each control offers: the regional narrows the teams, and both narrow the sellers. */
export function sellerOptions(people: SupportSalesperson[], { regional, team }: SellerFilter) {
  const ofRegional = inRegional(people, regional);
  return {
    regionals: distinct(people.map((person) => person.regional)),
    teams: distinct(ofRegional.map((person) => person.team)),
    sellers: inTeam(ofRegional, team),
  };
}

/** The filter without what no longer belongs: a team outside the regional, a seller outside both. */
export function keepWhatBelongs(people: SupportSalesperson[], filter: SellerFilter): SellerFilter {
  const team = sellerOptions(people, filter).teams.includes(filter.team) ? filter.team : "";
  const code = sellerOptions(people, { ...filter, team }).sellers.some((person) => person.code === filter.code) ? filter.code : "";
  return { regional: filter.regional, team, code };
}

/**
 * What the API filters by: the seller's code, or every code of the regional and the team.
 * Undefined with nothing chosen, which is no filter; an empty list brings no support at all.
 */
export function sellerCodes(people: SupportSalesperson[], filter: SellerFilter): string[] | undefined {
  if (!hasSellerFilter(filter)) return undefined;
  if (filter.code !== "") return [filter.code];
  return [...new Set(sellerOptions(people, filter).sellers.map((person) => person.code))];
}
