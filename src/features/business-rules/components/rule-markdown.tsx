"use client";

import Link from "next/link";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/shared/lib/utils";

import { resolveRuleLink } from "../lib/parse";

/** A rule's address inside the page: `?doc=slug#id`. */
export const ruleHref = (pathname: string, slug: string, hash?: string | null) =>
  `${pathname}?doc=${encodeURIComponent(slug)}${hash ? `#${hash}` : ""}`;

const link = "font-medium text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The Markdown of a rule document. Formulas (` ```formula `) sit in a monospaced box, tables keep
 * their columns in a box that scrolls, and a link to another document (`otro.md#id`) navigates
 * inside the page.
 */
export default function RuleMarkdown({ children, slug, pathname }: { children: string; slug: string; pathname: string }) {
  const components: Components = {
    p: ({ children: content }) => <p className="[&:not(:first-child)]:mt-2">{content}</p>,
    ul: ({ children: content }) => <ul className="list-disc space-y-1 pl-5 [&:not(:first-child)]:mt-1.5">{content}</ul>,
    ol: ({ children: content }) => <ol className="list-decimal space-y-1 pl-5 [&:not(:first-child)]:mt-1.5">{content}</ol>,
    li: ({ children: content }) => <li className="pl-0.5">{content}</li>,
    strong: ({ children: content }) => <strong className="font-semibold">{content}</strong>,
    a: ({ href = "", children: content }) => {
      const target = resolveRuleLink(href, slug);
      if (target) {
        return (
          <Link href={ruleHref(pathname, target.slug, target.hash)} className={link}>
            {content}
          </Link>
        );
      }
      return (
        <a href={href} target="_blank" rel="noreferrer" className={link}>
          {content}
        </a>
      );
    },
    // A long formula wraps instead of scrolling sideways: no scrollbar inside the card.
    pre: ({ children: content }) => (
      <pre className="my-2 rounded-md border border-border bg-canvas-subtle px-3 py-2 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap">
        {content}
      </pre>
    ),
    code: ({ className, children: content }) =>
      // A fenced block comes with its language; inside `pre` it takes the box's style.
      className ? (
        <code className={cn("font-mono", className)}>{content}</code>
      ) : (
        <code className="rounded-sm bg-canvas-subtle px-1 py-px font-mono text-[0.92em]">{content}</code>
      ),
    table: ({ children: content }) => (
      <div className="my-2 overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-max text-left text-[13px]">{content}</table>
      </div>
    ),
    thead: ({ children: content }) => <thead className="bg-canvas-subtle text-xs font-semibold text-text-secondary">{content}</thead>,
    tbody: ({ children: content }) => <tbody className="divide-y divide-border">{content}</tbody>,
    th: ({ children: content }) => <th scope="col" className="px-2.5 py-1.5">{content}</th>,
    td: ({ children: content }) => <td className="px-2.5 py-1.5 align-top">{content}</td>,
    h2: ({ children: content }) => <h3 className="mt-3 text-sm font-semibold">{content}</h3>,
    h3: ({ children: content }) => <h4 className="mt-3 text-sm font-semibold">{content}</h4>,
  };
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </Markdown>
  );
}
