import { apiFetch } from "@/shared/lib/api-client";

import type {
  PqrsfCatalog,
  PqrsfExecutive,
  PqrsfFormMode,
  PqrsfIntakeServices,
  PqrsfProductOption,
  PqrsfReceipt,
  PqrsfSubmission,
  PqrsfSupplierOption,
} from "../types/pqrsf-public.types";

/** An API without the classification catalog still serves the form: every type then asks for a written subject. */
function withDefaults(catalog: PqrsfCatalog): PqrsfCatalog {
  return {
    ...catalog,
    subjects: catalog.subjects ?? [],
    dependencies: catalog.dependencies ?? [],
    limits: catalog.limits ?? null,
    data_policy_url: catalog.data_policy_url ?? null,
  };
}

export async function getPqrsfCatalog(): Promise<PqrsfCatalog> {
  return withDefaults(
    await apiFetch<PqrsfCatalog>("/public/pqrsf/catalogs", { publicRequest: true })
  );
}

/** The intranet form's catalog: the public one with the internal types (producto o servicio no conforme). */
export async function getInternalPqrsfCatalog(): Promise<PqrsfCatalog> {
  return withDefaults(await apiFetch<PqrsfCatalog>("/pqrsf/internal-requests/catalog"));
}

export function searchPqrsfProducts(
  term: string,
  signal?: AbortSignal
): Promise<PqrsfProductOption[]> {
  return apiFetch<PqrsfProductOption[]>("/public/pqrsf/products", {
    query: { q: term, limit: 10 },
    publicRequest: true,
    signal,
  });
}

/** Sales executives the requester can name as responsible where the area asks for one. */
export function listPqrsfExecutives(): Promise<PqrsfExecutive[]> {
  return apiFetch<PqrsfExecutive[]>("/public/pqrsf/executives", { publicRequest: true });
}

/** The supplier involved in an internal request, by NIT or legal name (2+ characters). */
export function searchPqrsfSuppliers(
  term: string,
  signal?: AbortSignal
): Promise<PqrsfSupplierOption[]> {
  return apiFetch<PqrsfSupplierOption[]>("/pqrsf/internal-requests/suppliers", {
    query: { q: term, limit: 10 },
    signal,
  });
}

/**
 * The multipart body both forms send. The internal one leaves out the name and
 * the email (the API takes them from the session) and may name the supplier
 * involved, which the public endpoint refuses.
 */
function buildRequestForm(input: PqrsfSubmission, mode: PqrsfFormMode): FormData {
  const form = new FormData();
  const includeContact = mode === "public";

  form.append("request_type_id", input.request_type_id);
  form.append("site_id", input.site_id);
  if (input.sends_area && input.area_id) form.append("dependency_id", input.area_id);
  if (includeContact) form.append("full_name", input.full_name);
  form.append("business_name", input.business_name);
  form.append("nit", input.nit);
  form.append("address", input.address);
  form.append("department", input.department);
  form.append("city", input.city);
  if (includeContact) form.append("email", input.email);
  // Both are optional once a subject and cause are picked; an empty field is
  // left out instead of sent blank.
  if (input.subject) form.append("subject", input.subject);
  if (input.description) form.append("description", input.description);

  if (input.subject_id) {
    form.append("subject_id", input.subject_id);
    if (input.cause_id) form.append("cause_id", input.cause_id);
  }

  // Only where the attending area asks for one: the API refuses it elsewhere.
  if (input.sends_responsible && input.responsible_code) {
    form.append("responsible_code", input.responsible_code);
  }

  const products = input.products ?? [];
  if (products.length > 0) {
    form.append(
      "products",
      JSON.stringify(
        products.map((line) => ({
          invoice_number: line.invoice_number,
          sku: line.product?.sku ?? "",
          lots: line.lots.map((lot) => ({
            lot: lot.lot,
            // Without a date the key is left out: the API reads it as none.
            ...(lot.expiry_date ? { expiry_date: lot.expiry_date } : {}),
            affected_quantity: Number(lot.affected_quantity),
          })),
        }))
      )
    );
    if (input.pickup_order_requested) {
      form.append("pickup_order_requested", input.pickup_order_requested);
    }
    if (input.pickup_order_requested === "yes" && input.pickup_order_number) {
      form.append("pickup_order_number", input.pickup_order_number);
    }
    if (input.delivery_date) form.append("delivery_date", input.delivery_date);
  }

  if (input.document_request) {
    form.append("document_request", "true");
    form.append("document_category_id", input.document_category_id);
    for (const id of input.document_type_ids) {
      form.append("document_type_ids", id);
    }
    if (input.document_other) {
      form.append("document_other", input.document_other);
    }
  }

  // Optional: each goes only when filled.
  if (mode === "internal") {
    if (input.supplier_nit) form.append("supplier_nit", input.supplier_nit);
    if (input.supplier_name) form.append("supplier_name", input.supplier_name);
  }

  form.append("accepts_data_policy", input.accepts_data_policy ? "true" : "false");

  for (const image of input.images ?? []) {
    form.append("images", image, image.name);
  }
  for (const video of input.videos ?? []) {
    form.append("videos", video, video.name);
  }
  return form;
}

export function submitPqrsfRequest(
  input: PqrsfSubmission,
  idempotencyKey: string
): Promise<PqrsfReceipt> {
  return apiFetch<PqrsfReceipt>("/public/pqrsf/requests", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: buildRequestForm(input, "public"),
    publicRequest: true,
  });
}

/** Files the request as the signed-in collaborator (with the session cookie). */
export function submitInternalPqrsfRequest(
  input: PqrsfSubmission,
  idempotencyKey: string
): Promise<PqrsfReceipt> {
  return apiFetch<PqrsfReceipt>("/pqrsf/internal-requests", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: buildRequestForm(input, "internal"),
  });
}

export const PUBLIC_INTAKE_SERVICES: PqrsfIntakeServices = {
  getCatalog: getPqrsfCatalog,
  submit: submitPqrsfRequest,
};

export const INTERNAL_INTAKE_SERVICES: PqrsfIntakeServices = {
  getCatalog: getInternalPqrsfCatalog,
  submit: submitInternalPqrsfRequest,
  searchSuppliers: searchPqrsfSuppliers,
};
