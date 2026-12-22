"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A wide table's header stays at the top of the page while the rows scroll under it. A box with
 * `overflow-x: auto` would hold the sticky header inside itself, so while the table fits its box
 * the box clips instead (`overflow-x: clip` makes no scroll container). In a window too narrow
 * for the table the box scrolls sideways and the header goes up with the rows. `stuck` draws the
 * header's bottom line once rows pass under it.
 *
 * Give the header `sticky -top-6`: the workspace <main> has md:p-6 and sticky stops at its
 * padding, so with `top-0` the rows would show above the header.
 */
export function useStickyHead() {
  const boxRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const table = tableRef.current;
    if (!box || !table) return;
    const measure = () => setFits(table.offsetWidth <= box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    // The workspace scrolls inside its <main>, not the window.
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0)),
      { root: sentinel.closest("main"), threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return { boxRef, tableRef, sentinelRef, fits, stuck: fits && stuck };
}
