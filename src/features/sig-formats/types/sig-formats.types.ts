/** `indicador` is computed out of other formats (P.34.F.03), so nobody fills it. */
export type FormatKind = "inspeccion" | "indicador";

/** A format as the menu shows it: Formatos › Inspecciones › Extintores. */
export interface FormatSummary {
  id: string;
  /** SIG code, «P.26.F.01». */
  code: string;
  slug: string;
  /** The area that owns it. Not a filter: an area without formats of its own is served SST's. */
  area_slug: string;
  /** Only its own area sees it. */
  is_exclusive: boolean;
  kind: FormatKind;
  name: string;
  short_name: string;
  process_code: string;
  process_name: string;
  category: string;
  category_label: string;
  description: string | null;
  /** A lucide icon name. */
  icon: string | null;
  version: string;
  issued_on: string;
  inspections: number;
  last_inspected_on: string | null;
  /** Whether a historical workbook of this format can be read. */
  can_import: boolean;
}

export interface FormatVersion {
  version: string;
  issued_on: string;
  is_current: boolean;
  template_document_id: string | null;
  template_filename: string | null;
}

export interface Format extends FormatSummary {
  definition: FormatDefinition;
  versions: FormatVersion[];
  /** Fill inspections of this format (`formatos: manage` in its area). */
  can_register: boolean;
  /** Its original sheet, history loads and voids (`gestion-formatos: manage`). */
  can_manage: boolean;
}

// --- Definition (the JSON of a format version) ---

export type Tone = "ok" | "bad" | "na";

export interface ScaleOption {
  value: string;
  label: string;
  tone: Tone;
}

export type FieldType = "text" | "textarea" | "date" | "month" | "time" | "number" | "select" | "site" | "choice";

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  scale?: string;
  /** Columns under one heading: Cilindro, Gafas de seguridad. */
  group?: string;
  hint?: string;
  /** The least a `number` may be (0 for the kg weighed). */
  min?: number;
}

export interface ItemSpec {
  key: string;
  label: string;
  number?: string;
  hint?: string;
  /** `number` asks a figure instead of the scale (the F.05 hour meter). */
  type?: "choice" | "number";
}

interface SectionBase {
  key: string;
  title: string;
}

export interface ChecklistSection extends SectionBase {
  kind: "checklist";
  scale: string;
  answer_label?: string;
  required?: boolean;
  items: ItemSpec[];
  item_fields?: FieldSpec[];
}

export interface TableSection extends SectionBase {
  kind: "table";
  row_label?: string;
  min_rows?: number;
  max_rows?: number;
  columns: FieldSpec[];
}

export interface FieldsSection extends SectionBase {
  kind: "fields";
  fields: FieldSpec[];
}

export type SectionSpec = ChecklistSection | TableSection | FieldsSection;

export interface FormatDefinition {
  code: string;
  version: string;
  issued_on: string;
  title: string;
  instructions?: string;
  notes?: string[];
  scales: Record<string, ScaleOption[]>;
  header: FieldSpec[];
  sections: SectionSpec[];
  subject?: string[];
}

// --- Answers ---

export type AnswerValue = string | number;

/** A checklist item: its answer and the item's extra fields. */
export type ItemAnswer = { value?: AnswerValue } & Record<string, AnswerValue | undefined>;

export type ChecklistAnswers = Record<string, ItemAnswer>;
export type TableAnswers = Record<string, AnswerValue>[];
export type FieldsAnswers = Record<string, AnswerValue>;
export type SectionAnswers = ChecklistAnswers | TableAnswers | FieldsAnswers;

export interface InspectionRequest {
  inspected_on: string;
  header: Record<string, AnswerValue>;
  sections: Record<string, SectionAnswers>;
  inspector_name?: string;
  observations?: string;
}

// --- Inspections ---

export type InspectionSource = "app" | "importacion";

export interface InspectionSummary {
  id: string;
  /** «P.26.F.07-00012». */
  consecutive: string;
  number: number;
  format_id: string;
  format_code: string;
  version: string;
  inspected_on: string;
  site: string | null;
  subject: string | null;
  inspector_name: string;
  ok_count: number;
  bad_count: number;
  na_count: number;
  /** Decimal as a string («87.50»); null when nothing applied. */
  score: string | number | null;
  source: InspectionSource;
  registered_by_email: string;
  registered_by_name: string | null;
  registered_at: string;
  voided_at: string | null;
  void_reason: string | null;
  files: number;
}

export interface InspectionFile {
  document_id: string;
  name: string;
  /** `soporte` (a photo, a signed sheet) or `original` (the historical workbook). */
  kind: "soporte" | "original";
  uploaded_by: string;
  created_at: string;
}

export interface InspectionFormat {
  code: string;
  slug: string;
  name: string;
  short_name: string;
  process_code: string;
  process_name: string;
  version: string;
  issued_on: string;
}

export interface Inspection extends InspectionSummary {
  header: Record<string, AnswerValue>;
  sections: Record<string, SectionAnswers>;
  observations: string | null;
  voided_by: string | null;
  import_id: string | null;
  file_list: InspectionFile[];
  format: InspectionFormat;
  /** The definition of the version it was filled with, not the current one. */
  definition: FormatDefinition;
  can_attach: boolean;
}

export interface InspectionPage {
  items: InspectionSummary[];
  total: number;
  page: number;
  size: number;
}

export interface InspectionFilters {
  date_from?: string;
  date_to?: string;
  site: string;
  q: string;
  source: "" | InspectionSource;
  include_void: boolean;
  only_with_findings: boolean;
  page: number;
}

export interface FileLink {
  url: string;
  filename: string;
  expires_in: number;
}

// --- Indicator (P.34.F.03) ---

/** Kilograms by category and what share each destination takes, 0 to 100; null without kilograms. */
export interface IndicatorFigures {
  aprovechable_kg: string;
  no_aprovechable_kg: string;
  organico_kg: string;
  total_no_aprovechable_kg: string;
  total_no_peligroso_kg: string;
  biosanitario_kg: string;
  especiales_kg: string;
  quimicos_kg: string;
  total_especiales_quimicos_kg: string;
  raee_kg: string;
  total_otros_peligrosos_kg: string;
  total_kg: string;
  incineracion_pct: string | null;
  aprovechable_pct: string | null;
  relleno_sanitario_pct: string | null;
  otro_sistema_pct: string | null;
  /** Special and liquid chemical waste, which no indicator of the SIG's sheet takes. */
  sin_indicador_pct: string | null;
}

export type IndicatorMonth = IndicatorFigures & { month: string };
export type IndicatorSite = IndicatorFigures & { site: string | null };
export type IndicatorRow = IndicatorFigures & {
  day: string;
  site: string | null;
  /** Area the waste came from. */
  area: string | null;
  /** The residues weighed, by category. */
  residues: Record<string, string[]>;
};

export interface IndicatorSource {
  code: string;
  slug: string;
  short_name: string;
  inspections: number;
}

export interface Indicator {
  date_from: string;
  date_to: string;
  site: string | null;
  sources: IndicatorSource[];
  totals: IndicatorFigures;
  months: IndicatorMonth[];
  sites: IndicatorSite[];
  rows: IndicatorRow[];
  /** Kilograms of historical loads whose residue could not be read; in no figure. */
  unclassified_kg: string;
}

export interface IndicatorFilters {
  date_from?: string;
  date_to?: string;
  site: string;
}

// --- Historical loads ---

export interface PreviewRow {
  sheet: string;
  label: string;
  inspected_on: string | null;
  inspector_name: string | null;
  site: string | null;
  score: string | number | null;
  bad_count: number;
  answered: number;
  /** Why the inspection would be skipped; null when it loads. */
  error: string | null;
}

export interface ImportPreview {
  rows: PreviewRow[];
  issues: string[];
  /** The version printed in the workbook, and the one the inspections load with. */
  source_version: string | null;
  version: string;
  loadable: number;
}

export interface ImportRecord {
  id: string;
  filename: string;
  document_id: string | null;
  source_version: string | null;
  created: number;
  skipped: number;
  issues: string[];
  imported_by_email: string;
  imported_by_name: string | null;
  created_at: string;
}

export interface ImportResult extends ImportRecord {
  inspections: InspectionSummary[];
}
