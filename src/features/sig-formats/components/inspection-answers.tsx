import { Badge, type BadgeTone } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";

import { displayValue, scaleOf, toneOf } from "../lib/format";
import type {
  AnswerValue,
  ChecklistAnswers,
  FieldSpec,
  FieldsAnswers,
  FormatDefinition,
  SectionAnswers,
  TableAnswers,
  Tone,
} from "../types/sig-formats.types";

const TONE_BADGE: Record<Tone, BadgeTone> = { ok: "success", bad: "danger", na: "neutral" };

function Answer({ definition, scale, value }: { definition: FormatDefinition; scale?: string; value: AnswerValue | undefined }) {
  const tone = toneOf(scaleOf(definition, scale), value);
  const shown = displayValue(definition, { type: "choice", scale }, value);
  if (!shown) return <span className="text-text-secondary">Sin respuesta</span>;
  return <Badge tone={tone ? TONE_BADGE[tone] : "neutral"}>{shown}</Badge>;
}

function Value({ definition, spec, value }: { definition: FormatDefinition; spec: FieldSpec; value: AnswerValue | undefined }) {
  if (spec.type === "choice") return <Answer definition={definition} scale={spec.scale} value={value} />;
  const shown = displayValue(definition, spec, value);
  return shown ? <span className="break-words whitespace-pre-line">{shown}</span> : <span className="text-text-secondary">Sin dato</span>;
}

/** Label and value pairs, two columns from sm up. */
function Pairs({ definition, specs, values }: { definition: FormatDefinition; specs: FieldSpec[]; values: Record<string, AnswerValue | undefined> }) {
  const filled = specs.filter((spec) => values[spec.key] !== undefined && values[spec.key] !== "");
  if (filled.length === 0) return null;
  return (
    // Up to four pairs per line as the answers' column widens (`@container/answers` in the detail).
    <dl className="grid gap-x-6 gap-y-3 @lg/answers:grid-cols-2 @3xl/answers:grid-cols-3 @6xl/answers:grid-cols-4">
      {filled.map((spec) => (
        <div key={spec.key} className="min-w-0">
          <dt className="text-[13px] text-text-secondary">{spec.label}</dt>
          <dd className="text-sm">
            <Value definition={definition} spec={spec} value={values[spec.key]} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * An inspection read back with the definition of the version it was filled with: the header,
 * then each section as the sheet has it. Findings carry the danger badge, so they stand out in a
 * long checklist without reading every line.
 */
export default function InspectionAnswers({
  definition,
  header,
  sections,
}: {
  definition: FormatDefinition;
  header: Record<string, AnswerValue>;
  sections: Record<string, SectionAnswers>;
}) {
  return (
    <div className="space-y-6">
      {definition.header.length > 0 && (
        <section aria-labelledby="respuestas-encabezado" className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <h2 id="respuestas-encabezado" className="text-base font-semibold">
            Datos generales
          </h2>
          <Pairs definition={definition} specs={definition.header} values={header} />
        </section>
      )}

      {definition.sections.map((section) => {
        const answers = sections[section.key];
        const headingId = `respuestas-${section.key}`;
        return (
          <section key={section.key} aria-labelledby={headingId} className="space-y-3">
            <h2 id={headingId} className="text-base font-semibold">
              {section.title}
            </h2>

            {section.kind === "checklist" && (
              // Two columns of items when the column is wide, on a hairline grid like the form's.
              <ol
                className={cn(
                  "divide-y divide-border overflow-hidden rounded-lg border border-border",
                  "@5xl/answers:grid @5xl/answers:grid-cols-2 @5xl/answers:gap-px @5xl/answers:divide-y-0 @5xl/answers:bg-border",
                  "@5xl/answers:[&>li:last-child:nth-child(odd)]:col-span-2"
                )}
              >
                {section.items.map((item) => {
                  const answer = ((answers ?? {}) as ChecklistAnswers)[item.key] ?? {};
                  const extras = (section.item_fields ?? []).filter((spec) => answer[spec.key] !== undefined);
                  return (
                    <li key={item.key} className="space-y-2 bg-surface px-3 py-2.5 md:px-4">
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <div className="min-w-0">
                          <p className="text-sm">
                            {item.number && <span className="tabular mr-1.5 text-text-secondary">{item.number}</span>}
                            {item.label}
                          </p>
                          {/* An item worded as a fault («Se evidencian fugas») reads backwards without
                              the hint that says what complying is. */}
                          {item.hint && <p className="text-[13px] text-text-secondary">{item.hint}</p>}
                        </div>
                        <span className="shrink-0 text-sm">
                          {item.type === "number" ? (
                            <Value definition={definition} spec={{ key: "value", label: item.label, type: "number" }} value={answer.value} />
                          ) : (
                            <Answer definition={definition} scale={section.scale} value={answer.value} />
                          )}
                        </span>
                      </div>
                      {extras.length > 0 && (
                        <Pairs definition={definition} specs={extras} values={answer} />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {section.kind === "table" &&
              (((answers ?? []) as TableAnswers).length === 0 ? (
                <p className="text-sm text-text-secondary">Sin filas registradas.</p>
              ) : (
                <ol className="space-y-3">
                  {((answers ?? []) as TableAnswers).map((row, index) => (
                    <li key={index} className="space-y-3 rounded-lg border border-border bg-surface p-3 md:p-4">
                      <p className="font-medium">
                        {section.row_label ?? "Fila"} {index + 1}
                      </p>
                      <Pairs definition={definition} specs={section.columns.map((column) => (column.group ? { ...column, label: `${column.group} · ${column.label}` } : column))} values={row} />
                    </li>
                  ))}
                </ol>
              ))}

            {section.kind === "fields" &&
              (Object.keys((answers ?? {}) as FieldsAnswers).length === 0 ? (
                <p className="text-sm text-text-secondary">Sin diligenciar.</p>
              ) : (
                <div className="rounded-lg border border-border bg-surface p-4">
                  <Pairs definition={definition} specs={section.fields} values={(answers ?? {}) as FieldsAnswers} />
                </div>
              ))}
          </section>
        );
      })}
    </div>
  );
}
