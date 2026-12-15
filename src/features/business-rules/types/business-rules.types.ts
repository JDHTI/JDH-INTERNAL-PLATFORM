/*
 * The API names these fields in Spanish on purpose (API #197): they mirror the headers of the
 * rule documents BI reads in docs/reglas/.
 */

/** One rule of a document: its anchor and its title. */
export interface RuleRef {
  id: string;
  titulo: string;
}

/** `GET /business-rules`: the documents, already in order. */
export interface RulesDocSummary {
  slug: string;
  titulo: string;
  resumen: string;
  /** Catalog keys of the modules the document covers. */
  modulos: string[];
  reglas: RuleRef[];
}

/** `GET /business-rules/{slug}`. */
export interface RulesDoc extends RulesDocSummary {
  /** No YAML header; «Ajuste de criterios» values already written in. */
  markdown: string;
  /** False when «Ajuste de criterios» could not be read: some values are the defaults. */
  valores_vigentes: boolean;
}
