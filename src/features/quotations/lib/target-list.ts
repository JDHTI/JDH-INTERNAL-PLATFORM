import type { Quotation, QuotationSummary } from "../types/quotations.types";

type Listed = Pick<QuotationSummary, "price_list_id" | "export_price_list_id">;

/** The list SIESA writes: the chosen or new one, else the one it was quoted with (API #254). */
export const targetList = (item: Listed) => item.export_price_list_id ?? item.price_list_id;

/** The prices go to another list than the one it was quoted with. */
export const goesToAnotherList = (item: Listed) => item.export_price_list_id !== null && item.export_price_list_id !== item.price_list_id;

/**
 * A whole NIT whose branches carry several lists: asking for the update may need one of them
 * (422 `elige_lista`). A quotation by branch or by group always updates its own.
 */
export const hasSeveralLists = (quotation: Quotation) =>
  quotation.kind === "cotizacion" &&
  !quotation.customer_branch_id &&
  !quotation.business_group &&
  quotation.warnings.some((warning) => warning.code === "listas_distintas");
