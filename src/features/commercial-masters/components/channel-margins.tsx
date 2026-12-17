import { CHANNEL_MARGINS_HELP, MARGIN_LABELS, formatMargin, marginRuleLabel } from "../lib/margins";
import { CHANNEL_MARGIN_FIELDS, type CommercialProduct } from "../types/commercial-master.types";

/**
 * The four channel margins, read-only, each with the rule it came from (API #222). They are set in
 * Ajuste de márgenes, never on the product.
 */
export default function ChannelMargins({ product, withHelp = false }: { product: CommercialProduct; withHelp?: boolean }) {
  return (
    <div className="space-y-2">
      {withHelp && <p className="text-[13px] text-text-secondary">{CHANNEL_MARGINS_HELP}</p>}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
        {CHANNEL_MARGIN_FIELDS.map((field) => {
          const origin = marginRuleLabel(product.margin_rules?.[field]);
          return (
            <div key={field}>
              <dt className="text-xs text-text-secondary">{MARGIN_LABELS[field]}</dt>
              <dd className="font-medium tabular-nums">
                {formatMargin(product[field])}
                {origin && <span className="ml-1.5 text-xs font-normal text-text-secondary">· {origin}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
