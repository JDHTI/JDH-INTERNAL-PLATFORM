"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BookOpen, ChevronDown, CloudOff, Info, Link2, Lock, RefreshCw, SearchX } from "lucide-react";
import { toast } from "sonner";

import StatePanel from "@/shared/components/state-panel";
import { Button } from "@/shared/components/ui/button";
import { ScrollCue } from "@/shared/components/ui/scroll-cue";
import { SearchInput } from "@/shared/components/ui/search-input";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { useScrollHints } from "@/shared/hooks/use-scroll-hints";
import { ApiError, errorMessage } from "@/shared/lib/api-client";
import { cn } from "@/shared/lib/utils";

import { useRulesDocs, useRulesIndex } from "../hooks/use-business-rules";
import { type ParsedDoc, type ParsedRule, parseRulesDoc, searchable } from "../lib/parse";
import type { RulesDoc, RulesDocSummary } from "../types/business-rules.types";
import RuleMarkdown, { ruleHref } from "./rule-markdown";

/** Fewer letters than this find half of every rule. */
const MIN_SEARCH = 2;

interface LoadedDoc {
  doc: RulesDoc;
  parsed: ParsedDoc;
}

/**
 * BI's business rules, read only: the index of documents on the left with their rules, the
 * document in the middle with one card per rule, and a search over every rule of every document.
 * The address says which document (`?doc=`) and which rule (`#id`), so a rule can be linked.
 */
export default function BusinessRulesView() {
  const pathname = usePathname();
  const params = useSearchParams();
  const index = useRulesIndex();
  const summaries = useMemo(() => index.data ?? [], [index.data]);
  const queries = useRulesDocs(summaries.map((item) => item.slug));
  const [text, setText] = useState("");
  const q = searchable(useDebouncedValue(text.trim(), 200));
  const searching = q.length >= MIN_SEARCH;

  // A few documents of a few hundred lines: parsing them on each render costs less than keeping it in sync.
  const loaded = new Map<string, LoadedDoc>();
  for (const query of queries) if (query.data) loaded.set(query.data.slug, { doc: query.data, parsed: parseRulesDoc(query.data.markdown) });
  // Following a link leaves the search: the page shows the document it points to.
  const leaveSearch = () => setText("");

  const requested = params.get("doc");
  const current = summaries.find((item) => item.slug === requested) ?? summaries[0];
  const currentQuery = current ? queries[summaries.indexOf(current)] : undefined;
  const currentDoc = current ? loaded.get(current.slug) : undefined;

  // A link with a rule's anchor lands on it once its document is on screen.
  const ready = Boolean(currentDoc) && !searching;
  useEffect(() => {
    if (!ready) return;
    const go = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [ready, current?.slug]);

  if (index.isPending) {
    return <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label="Cargando las reglas de negocio" />;
  }
  if (index.isError) {
    if (index.error instanceof ApiError && index.error.status === 403) {
      return (
        <StatePanel icon={Lock} title="No tienes acceso a las reglas de negocio">
          Tu rol en el área no incluye este módulo. Pídelo al líder del área.
        </StatePanel>
      );
    }
    return <LoadError error={index.error} onRetry={() => void index.refetch()} subject="las reglas de negocio" />;
  }
  if (summaries.length === 0 || !current) {
    return (
      <StatePanel icon={BookOpen} title="Aún no hay reglas publicadas">
        Las reglas se escriben en la API y aparecen aquí cuando se despliegan.
      </StatePanel>
    );
  }

  return (
    <div className="space-y-4">
      <SearchInput
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Buscar regla por título o texto"
        aria-label="Buscar en todas las reglas"
        wrapperClassName="max-w-xl"
      />
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <RulesIndex summaries={summaries} current={current.slug} pathname={pathname} onNavigate={leaveSearch} />
        <div className="min-w-0">
          {searching ? (
            <SearchResults
              q={q}
              summaries={summaries}
              loaded={loaded}
              pending={queries.some((query) => query.isPending)}
              pathname={pathname}
              onNavigate={leaveSearch}
            />
          ) : currentDoc ? (
            <DocView loaded={currentDoc} pathname={pathname} />
          ) : currentQuery?.isError ? (
            <LoadError error={currentQuery.error} onRetry={() => void currentQuery.refetch()} subject={current.titulo} />
          ) : (
            <div className="h-96 animate-pulse rounded-lg bg-canvas-subtle" aria-busy="true" aria-label={`Cargando ${current.titulo}`} />
          )}
        </div>
      </div>
    </div>
  );
}

function LoadError({ error, onRetry, subject }: { error: Error; onRetry: () => void; subject: string }) {
  return (
    <StatePanel
      icon={CloudOff}
      tone="danger"
      title={`No se pudo cargar ${subject}`}
      action={
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Reintentar
        </Button>
      }
    >
      {errorMessage(error)}
    </StatePanel>
  );
}

/**
 * The documents and, folded under each, its rules. The one on screen starts open and folds like
 * the rest; its title stays bold. On a phone the
 * index folds into one row above the document.
 */
function RulesIndex({
  summaries,
  current,
  pathname,
  onNavigate,
}: {
  summaries: RulesDocSummary[];
  current: string;
  pathname: string;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState<Set<string>>(() => new Set([current]));
  // Opening another document unfolds it once; after that it folds like any other, and only the
  // bold title says it is the one on screen.
  const [opened, setOpened] = useState(current);
  if (opened !== current) {
    setOpened(current);
    setOpen((before) => new Set(before).add(current));
  }
  const { attach, hints, style, scrollPage } = useScrollHints<HTMLElement>();
  const toggle = (slug: string) =>
    setOpen((before) => {
      const next = new Set(before);
      if (!next.delete(slug)) next.add(slug);
      return next;
    });
  const list = (
    <ul className="space-y-0.5 text-sm">
      {summaries.map((item) => {
        const expanded = open.has(item.slug);
        const listId = `rules-index-${item.slug}`;
        return (
          <li key={item.slug}>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggle(item.slug)}
                aria-expanded={expanded}
                aria-controls={listId}
                aria-label={`${expanded ? "Ocultar" : "Ver"} las reglas de ${item.titulo}`}
                className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-lg:size-11"
              >
                <ChevronDown className={cn("size-4 transition-transform duration-150", !expanded && "-rotate-90")} aria-hidden="true" />
              </button>
              <Link
                href={ruleHref(pathname, item.slug)}
                onClick={onNavigate}
                aria-current={item.slug === current ? "page" : undefined}
                className={cn(
                  "min-w-0 flex-1 rounded-sm px-1.5 py-1 hover:bg-canvas-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-lg:py-2.5",
                  item.slug === current ? "font-semibold text-text-primary" : "text-text-secondary"
                )}
              >
                {item.titulo}
              </Link>
            </div>
            {expanded && (
              <ul id={listId} className="mb-1 ml-8 space-y-0.5 border-l border-border pl-2">
                {item.reglas.map((rule) => (
                  <li key={rule.id}>
                    <Link
                      href={ruleHref(pathname, item.slug, rule.id)}
                      onClick={onNavigate}
                      className="block rounded-sm px-1.5 py-0.5 text-[13px] text-text-secondary hover:bg-canvas-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-lg:py-2"
                    >
                      {rule.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      <details className="rounded-lg border border-border bg-surface lg:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">Índice de reglas</summary>
        <nav aria-label="Índice de reglas" className="border-t border-border p-2">
          {list}
        </nav>
      </details>
      {/* No scrollbar: the faded edge and the chevrons say there is more, as in the sidebar. */}
      <div className="relative hidden self-start lg:sticky lg:top-4 lg:block">
        <nav
          ref={attach}
          aria-label="Índice de reglas"
          style={style}
          className="no-scrollbar max-h-[calc(100vh-8rem)] overflow-y-auto"
        >
          {list}
        </nav>
        <ScrollCue hints={hints} onScroll={scrollPage} />
      </div>
    </>
  );
}

function DocView({ loaded, pathname }: { loaded: LoadedDoc; pathname: string }) {
  const { doc, parsed } = loaded;
  return (
    <article aria-labelledby={`doc-${doc.slug}`} className="space-y-4">
      <header className="space-y-1">
        <h2 id={`doc-${doc.slug}`} className="text-lg font-semibold">{doc.titulo}</h2>
        <p className="max-w-prose text-sm text-text-secondary">{doc.resumen}</p>
      </header>
      {!doc.valores_vigentes && (
        <p role="status" className="flex items-start gap-1.5 text-[13px] text-text-secondary">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Algunos valores son los de por defecto: no se pudo leer Ajuste de criterios.
        </p>
      )}
      {parsed.intro && (
        <div className="max-w-prose text-sm">
          <RuleMarkdown slug={doc.slug} pathname={pathname}>{parsed.intro}</RuleMarkdown>
        </div>
      )}
      <div className="space-y-3">
        {parsed.rules.map((rule) => (
          <RuleCard key={rule.id} rule={rule} slug={doc.slug} pathname={pathname} />
        ))}
      </div>
    </article>
  );
}

function RuleCard({ rule, slug, pathname }: { rule: ParsedRule; slug: string; pathname: string }) {
  const copy = async () => {
    const url = `${window.location.origin}${ruleHref(pathname, slug, rule.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Enlace copiado.");
    } catch {
      toast.error("No se pudo copiar el enlace. Cópialo de la barra de direcciones.");
    }
  };
  return (
    <section id={rule.id} aria-labelledby={`${rule.id}-title`} className="scroll-mt-4 rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 id={`${rule.id}-title`} className="text-base font-semibold">{rule.title}</h3>
        <Button variant="ghost" size="sm" onClick={() => void copy()} className="shrink-0 max-md:h-11">
          <Link2 aria-hidden="true" /> Copiar enlace<span className="sr-only"> de la regla {rule.title}</span>
        </Button>
      </div>
      <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)]">
        {rule.fields.map((field) => (
          <div key={field.label} className="contents">
            <dt className="text-[13px] font-medium text-text-secondary sm:pt-px">{field.label}</dt>
            <dd className="min-w-0">
              <RuleMarkdown slug={slug} pathname={pathname}>{field.body}</RuleMarkdown>
            </dd>
          </div>
        ))}
      </dl>
      {rule.extra && (
        <div className="mt-3 text-sm">
          <RuleMarkdown slug={slug} pathname={pathname}>{rule.extra}</RuleMarkdown>
        </div>
      )}
    </section>
  );
}

/** Every rule whose title or text holds all the words typed, grouped by document. */
function SearchResults({
  q,
  summaries,
  loaded,
  pending,
  pathname,
  onNavigate,
}: {
  q: string;
  summaries: RulesDocSummary[];
  loaded: Map<string, LoadedDoc>;
  pending: boolean;
  pathname: string;
  onNavigate: () => void;
}) {
  const words = q.split(" ").filter(Boolean);
  const groups = summaries.flatMap((summary) => {
    const item = loaded.get(summary.slug);
    if (!item) return [];
    const rules = item.parsed.rules.filter((rule) => words.every((word) => rule.searchText.includes(word)));
    return rules.length > 0 ? [{ doc: item.doc, rules }] : [];
  });
  const total = groups.reduce((sum, group) => sum + group.rules.length, 0);

  return (
    <div className="space-y-5">
      <p className="text-sm text-text-secondary" aria-live="polite">
        {total === 0
          ? pending
            ? "Buscando…"
            : "Ninguna regla coincide."
          : `${total} ${total === 1 ? "regla coincide" : "reglas coinciden"}${pending ? "; faltan documentos por cargar" : ""}.`}
      </p>
      {total === 0 && !pending && (
        <StatePanel icon={SearchX} title="Sin coincidencias">
          Prueba con otra palabra o con menos palabras.
        </StatePanel>
      )}
      {groups.map((group) => (
        <section key={group.doc.slug} aria-labelledby={`results-${group.doc.slug}`} className="space-y-3">
          <h2 id={`results-${group.doc.slug}`} className="text-base font-semibold">
            <Link href={ruleHref(pathname, group.doc.slug)} onClick={onNavigate} className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {group.doc.titulo}
            </Link>
          </h2>
          {group.rules.map((rule) => (
            <RuleCard key={rule.id} rule={rule} slug={group.doc.slug} pathname={pathname} />
          ))}
        </section>
      ))}
    </div>
  );
}
