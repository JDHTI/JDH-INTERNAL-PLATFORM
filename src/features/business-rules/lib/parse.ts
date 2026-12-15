/**
 * A rule document as the API serves it (API #197): an optional introduction, then one
 * `## Title {#id}` section per rule. Each rule is a list of bold labels, always in the same order;
 * only «Qué hace», «Dónde aplica» and «Desde» are required.
 */

export const RULE_FIELDS = [
  "Qué hace",
  "Dónde aplica",
  "Cálculo",
  "Excepciones",
  "Parámetro",
  "Ejemplo",
  "Pendiente",
  "Desde",
] as const;

export interface RuleField {
  label: string;
  /** The field's Markdown, its continuation lines taken out of the list item. */
  body: string;
}

export interface ParsedRule {
  id: string;
  title: string;
  fields: RuleField[];
  /** Whatever the section holds outside the labelled list, shown after the fields. */
  extra: string;
  /** Title and text without accents or markup, lower case, for the search. */
  searchText: string;
}

export interface ParsedDoc {
  intro: string;
  rules: ParsedRule[];
}

const HEADING = /^##\s+(.+?)\s*(?:\{#([\w-]+)\})?\s*$/;
const FIELD = /^- \*\*(.+?):\*\*\s?(.*)$/;
const FENCE = /^\s*(```|~~~)/;

/** Lower case, no accents, no Markdown marks: «Cálculo» and «calculo» find the same rule. */
export function searchable(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[*_`#>|[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

const slugify = (title: string) =>
  searchable(title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A continuation line belongs to the list item above it: its two spaces of indent come off. */
const dedent = (line: string) => line.replace(/^ {1,2}/, "");

function parseRule(title: string, id: string, lines: string[]): ParsedRule {
  const fields: RuleField[] = [];
  const extra: string[] = [];
  let current: { label: string; lines: string[] } | null = null;
  let fenced = false;
  const close = () => {
    if (current) fields.push({ label: current.label, body: current.lines.join("\n").trim() });
    current = null;
  };

  for (const line of lines) {
    const match = !fenced && FIELD.exec(line);
    if (match) {
      close();
      current = { label: match[1].trim(), lines: [match[2]] };
    } else if (current && (line.trim() === "" || /^\s/.test(line) || fenced)) {
      current.lines.push(dedent(line));
    } else {
      // A line at the margin that is not a label ends the list.
      close();
      extra.push(line);
    }
    if (FENCE.test(line)) fenced = !fenced;
  }
  close();

  return {
    id,
    title,
    fields,
    extra: extra.join("\n").trim(),
    searchText: searchable([title, ...lines].join(" ")),
  };
}

export function parseRulesDoc(markdown: string): ParsedDoc {
  const intro: string[] = [];
  const rules: ParsedRule[] = [];
  let section: { title: string; id: string; lines: string[] } | null = null;
  let fenced = false;

  for (const line of markdown.split(/\r?\n/)) {
    const heading = !fenced && HEADING.exec(line);
    if (heading) {
      if (section) rules.push(parseRule(section.title, section.id, section.lines));
      section = { title: heading[1].trim(), id: heading[2] ?? slugify(heading[1]), lines: [] };
    } else if (section) {
      section.lines.push(line);
    } else {
      intro.push(line);
    }
    if (FENCE.test(line)) fenced = !fenced;
  }
  if (section) rules.push(parseRule(section.title, section.id, section.lines));

  return { intro: intro.join("\n").trim(), rules };
}

/**
 * Where a link of the Markdown goes: another document (`otro.md#id`), a rule of this one (`#id`),
 * or outside the page (null).
 */
export function resolveRuleLink(href: string, currentSlug: string): { slug: string; hash: string | null } | null {
  const doc = /^(?:\.\/)?([\w-]+)\.md(?:#([\w-]+))?$/.exec(href);
  if (doc) return { slug: doc[1], hash: doc[2] ?? null };
  const anchor = /^#([\w-]+)$/.exec(href);
  if (anchor) return { slug: currentSlug, hash: anchor[1] };
  return null;
}
