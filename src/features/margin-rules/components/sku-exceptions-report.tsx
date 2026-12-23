import { sameMargin } from "@/features/commercial-masters/lib/margins";
import { cn } from "@/shared/lib/utils";

import { formatCount, formatMargin } from "../lib/format";
import type { SkuExceptionsReport as Report } from "../types/margin-rules.types";

/** What saving would do to each reference: the new ones, the ones that change and the ones left out. */
export default function SkuExceptionsReport({ report, margin }: { report: Report; /** The one being set, a fraction. */ margin: string }) {
  const updated = report.items.filter((item) => item.action === "actualizar");
  return (
    <section className="space-y-3 border-t border-border pt-4 text-sm" aria-label="Qué pasa al guardar">
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border">
        <Count label="Se crean" value={report.created} />
        <Count label="Se actualizan" value={report.updated} />
        <Count label="Quedan por fuera" value={report.rejected.length} warn />
      </dl>
      {report.unchanged > 0 && (
        <p className="text-text-secondary">
          {report.unchanged === 1 ? "1 ya tiene ese margen y no cambia." : `${formatCount(report.unchanged)} ya tienen ese margen y no cambian.`}
        </p>
      )}
      {updated.length > 0 && (
        <List title="Se actualizan" head={["Referencia", "Antes", "Nuevo"]}>
          {updated.map((item) => (
            <tr key={item.sku}>
              <td className="px-3 py-1.5 font-mono text-[13px]">{item.sku}</td>
              <td className="px-3 py-1.5 text-right tabular-nums text-text-secondary">{formatMargin(item.previous_margin)}</td>
              <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                {sameMargin(item.previous_margin, margin) ? "Solo la observación" : formatMargin(margin)}
              </td>
            </tr>
          ))}
        </List>
      )}
      {report.rejected.length > 0 && (
        <List title="Quedan por fuera" head={["Referencia", "Motivo"]}>
          {report.rejected.map((item) => (
            <tr key={item.sku}>
              <td className="px-3 py-1.5 font-mono text-[13px]">{item.sku}</td>
              <td className="px-3 py-1.5">{item.reason}</td>
            </tr>
          ))}
        </List>
      )}
    </section>
  );
}

function Count({ label, value, warn = false }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="bg-surface px-3 py-2">
      <dt className="text-xs text-text-secondary">{label}</dt>
      <dd className={cn("text-lg font-semibold tabular-nums", warn && value > 0 && "text-warning")}>{formatCount(value)}</dd>
    </div>
  );
}

function List({ title, head, children }: { title: string; head: string[]; children: React.ReactNode }) {
  return (
    <div className="max-h-44 overflow-auto rounded-lg border border-border [scrollbar-width:thin]">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="sticky top-0 bg-canvas-subtle text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
          <tr>
            {head.map((label) => (
              <th key={label} scope="col" className={cn("px-3 py-1.5", head.length === 3 && label !== head[0] && "text-right")}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
