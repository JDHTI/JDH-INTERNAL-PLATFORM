"use client";

import { ROUTE_LABELS } from "../lib/pickup-order";
import type { PqrsfCase } from "../types/pqrsf.types";

/**
 * What the case is about, as the customer classified it. The subject and cause
 * change only by reclassifying; the pickup order and the delivery date have
 * their own section (CasePickupOrder), open to any case.
 */
export default function CaseClassification({ item }: { item: PqrsfCase }) {
  const classification = item.classification;
  const hasProducts = (item.products ?? []).length > 0;
  const facts: [string, string | null][] = [
    ["Área elegida", classification?.requested_area?.name ?? null],
    ["Asunto", classification?.subject?.name ?? null],
    ["Causal", classification?.cause?.name ?? null],
    ["Ruta", classification?.route ? ROUTE_LABELS[classification.route] : null],
  ];
  const isClassified = facts.some(([, value]) => value);
  // A case without classification or products has nothing to show here.
  if (!isClassified && !hasProducts) return null;

  return (
    <section aria-labelledby="classification-heading" className="space-y-3">
      <h2 id="classification-heading" className="text-base font-semibold">
        Clasificación
      </h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-border p-4 text-sm lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0 space-y-0.5">
            <dt className="text-[13px] text-text-secondary">{label}</dt>
            <dd className="break-words">
              {value ?? <span className="text-text-secondary">Sin dato</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
