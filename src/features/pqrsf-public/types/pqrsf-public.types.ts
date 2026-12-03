export interface PqrsfRequestType {
  id: string;
  code: string;
  name: string;
  /** Only petitions: the customer can say they are asking for documents. */
  allows_document_request: boolean;
  allows_attachments: boolean;
  /** One short line shown under the option, always visible (at most 120 characters). */
  description: string | null;
  /** The customer says which area the request is for (all but compliments). Absent on an older API. */
  asks_area?: boolean;
}

export interface PqrsfCause {
  id: string;
  code: string;
  name: string;
  description: string | null;
  /** «Otro»: the description becomes required. */
  is_other: boolean;
  allows_product: boolean;
  requires_product: boolean;
  /** Every lot must carry its expiry date (otherwise it is optional). */
  requires_expiry?: boolean;
  /** The area that attends it: the cause is listed under this area. Null: the subject's. */
  dependency_id?: string | null;
}

export interface PqrsfSubject {
  id: string;
  code: string;
  name: string;
  description: string | null;
  /** Codes of the request types that offer it. */
  request_type_codes: string[];
  is_other: boolean;
  causes: PqrsfCause[];
  /** The area that attends it when the cause has none; the cause routes the case. */
  dependency_id?: string | null;
  /** Every area the subject is listed under: its own and those of its causes. */
  dependency_ids?: string[];
}

/** An area the subjects belong to, offered to narrow the list of subjects. */
export interface PqrsfDependency {
  id: string;
  code: string;
  name: string;
  /** A request this area attends names its responsible: the sales executive (Comercial). */
  asks_responsible?: boolean;
}

/** A sales executive the requester can name as responsible. The email never leaves the API. */
export interface PqrsfExecutive {
  code: string;
  name: string;
}

/** A product found by reference or name. The public search never sends the supplier. */
export interface PqrsfProductOption {
  sku: string;
  description: string | null;
}

/** A legal supplier the internal form offers as the supplier involved (one per NIT). */
export interface PqrsfSupplierOption {
  /** Without the check digit. */
  nit: string;
  name: string;
  city: string | null;
}

/** Who files an internal request: shown read-only, the API takes it from the session. */
export interface PqrsfReporter {
  name: string;
  email: string;
}

export type PickupOrderAnswer = "yes" | "no" | "unknown";

/** One lot of a product as the form holds it: a product may come from several. */
export interface PqrsfLot {
  /** Only for React keys: lots are added and removed in any order. */
  key: string;
  lot: string;
  /** AAAA-MM-DD, as the date picker gives it; empty when the lot has none. */
  expiry_date: string;
  affected_quantity: string;
}

/** A product as the form holds it, before it is sent. */
export interface PqrsfProductLine {
  /** Only for React keys: lines are added and removed in any order. */
  key: string;
  invoice_number: string;
  product: PqrsfProductOption | null;
  lots: PqrsfLot[];
}

export interface PqrsfSite {
  id: string;
  code: string;
  name: string;
}

export interface PqrsfDocumentOption {
  id: string;
  name: string;
}

export interface PqrsfDocumentCategory {
  id: string;
  code: string;
  name: string;
  documents: PqrsfDocumentOption[];
}

export interface PqrsfCatalog {
  request_types: PqrsfRequestType[];
  sites: PqrsfSite[];
  document_categories: PqrsfDocumentCategory[];
  subjects: PqrsfSubject[];
  /** Areas of the subjects. Empty from an API that does not publish them: then there is no area filter. */
  dependencies: PqrsfDependency[];
  /** What evidence the form takes. Null from an API that does not publish it. */
  limits: AttachmentLimits | null;
  /** The data-treatment policy the requester accepts before sending. */
  data_policy_url: string | null;
}

/** Evidence the public form accepts. Sizes are in MB of 1024 × 1024 bytes. */
export interface AttachmentLimits {
  max_images: number;
  max_image_mb: number;
  max_total_image_mb: number;
  /** Without the dot: "jpg", "png". */
  image_extensions: string[];
  max_videos: number;
  max_video_mb: number;
  video_extensions: string[];
}

export interface PqrsfFormValues {
  request_type_id: string;
  site_id: string;
  /**
   * The area the request is for. It narrows the subjects on screen, and is sent
   * as `dependency_id` where the type asks for it; the cause still routes a case
   * that has one.
   */
  area_id: string;
  full_name: string;
  business_name: string;
  nit: string;
  address: string;
  department: string;
  city: string;
  email: string;
  subject: string;
  description: string;
  document_request: boolean;
  document_category_id: string;
  document_type_ids: string[];
  document_other: string;
  subject_id: string;
  cause_id: string;
  pickup_order_requested: PickupOrderAnswer | "";
  pickup_order_number: string;
  /** AAAA-MM-DD: when the order with the products was delivered; required with products. */
  delivery_date: string;
  /** Code of the sales executive named responsible, where the attending area asks for one. */
  responsible_code: string;
  /** The requester accepted the data-treatment policy; nothing is sent without it. */
  accepts_data_policy: boolean;
  /**
   * The supplier involved, optional and only on the internal form: picked from
   * the legal supplier master or typed. A NIT the master knows takes its name.
   */
  supplier_nit: string;
  supplier_name: string;
}

export interface PqrsfSubmission extends PqrsfFormValues {
  /** Whether `area_id` goes to the API (only types with `asks_area`). */
  sends_area?: boolean;
  /** Whether `responsible_code` goes to the API: the API refuses it where nobody is asked for. */
  sends_responsible?: boolean;
  images?: File[];
  videos?: File[];
  products?: PqrsfProductLine[];
}

export interface PqrsfReceipt {
  id: string;
  reference: string;
  /** The case consecutive (Q26MD0012), the number the customer quotes. Null if the case could not be opened yet. */
  tracking_code?: string | null;
  created_at: string;
}

/** Fields that hold a string, the ones the generic text handlers work on. */
export type PqrsfTextField = {
  [Field in keyof PqrsfFormValues]: PqrsfFormValues[Field] extends string ? Field : never;
}[keyof PqrsfFormValues];

/** Where an error can be shown: a text field, the attachments, the document choice, the products or the policy. */
export type PqrsfErrorField =
  | PqrsfTextField
  | "images"
  | "documents"
  | "products"
  | "accepts_data_policy";

/**
 * Who the form is for. `public`: customers, without a session. `internal`: a
 * signed-in collaborator (producto o servicio no conforme); the name and email
 * come from the session, so the form does not ask for them.
 */
export type PqrsfFormMode = "public" | "internal";

/** What the form loads and sends: the public and the internal form differ only here. */
export interface PqrsfIntakeServices {
  getCatalog: () => Promise<PqrsfCatalog>;
  submit: (input: PqrsfSubmission, idempotencyKey: string) => Promise<PqrsfReceipt>;
  /** The supplier involved: only the internal form looks it up. */
  searchSuppliers?: (term: string, signal?: AbortSignal) => Promise<PqrsfSupplierOption[]>;
}
