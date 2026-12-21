import { Boxes, Building, Factory, Users, type LucideIcon } from "lucide-react";

import type { ColumnFilterParam, CommercialMasterKey, HeaderFilterMode } from "../types/commercial-master.types";
import { FILTER_TEXTS, type FilterText } from "./filter-texts";

/**
 * `nits` is a commercial supplier's NITs, the primary first; `sku` is the product code that opens the product's detail; `supplier` is the
 * commercial supplier's name with its code under it; `points` is a percentage
 * the API sends in points (19 is 19 %); `money` a peso amount, a dash at 0;
 * `tax_group` the consumption tax group with its name (0503 vino, 0509 licores).
 */
export type ColumnKind = "text" | "mono" | "active" | "count" | "pct" | "nits" | "sku" | "supplier" | "points" | "money" | "tax_group";

export interface MasterColumn {
  key: string;
  label: string;
  kind?: ColumnKind;
  /** Filtered from its header (`HeaderFilter`): the API parameter and how it matches. */
  filter?: { param: ColumnFilterParam; mode: HeaderFilterMode };
}

/**
 * A dropdown that sends one query parameter; empty means no filter. Its words (label, empty
 * value, fixed options, the search inside the list) come from `FILTER_TEXTS`.
 */
export interface DropdownFilter {
  param: string;
  text: FilterText;
  /**
   * Options that come from the API instead of `text.options`: the products' suppliers and
   * categories (`GET /commercial/products/options`), the customers' channels and billing centers
   * (`GET /commercial/customers/options`). Long lists, so the dropdown takes a search box.
   */
  optionsFrom?: "suppliers" | "categories" | "channels" | "billing_centers";
  /**
   * A checklist instead of a dropdown: the parameter repeats once per ticked value and brings any
   * of them. Nothing ticked, or every one, sends nothing. `plural` names the ticked count
   * («Categorías: 3») and the search inside the panel.
   */
  multiple?: { plural: string; allWord: "todos" | "todas" };
}

/** `is_active` on every master. For customers and legal suppliers, active means the third party and the branch are. */
const STATE_FILTER: DropdownFilter = { param: "is_active", text: FILTER_TEXTS.state };

/** «Todos», the default, sends no `has_margin`. */
const MARGIN_FILTER: DropdownFilter = { param: "has_margin", text: FILTER_TEXTS.margin };

const SUPPLIER_FILTER: DropdownFilter = { param: "commercial_supplier_code", text: FILTER_TEXTS.supplier, optionsFrom: "suppliers" };

/** Several at once (API #208): `?category=A&category=B` brings any of them. */
const CATEGORY_FILTER: DropdownFilter = {
  param: "category",
  text: FILTER_TEXTS.category,
  optionsFrom: "categories",
  multiple: { plural: "Categorías", allWord: "todas" },
};

/** The customers' channel, by its name. */
const CHANNEL_FILTER: DropdownFilter = { param: "channel", text: FILTER_TEXTS.channel, optionsFrom: "channels" };

/** The customers' billing operation center, by its code, shown with its name (API #208). */
const BILLING_CENTER_FILTER: DropdownFilter = { param: "billing_center_code", text: FILTER_TEXTS.billingCenter, optionsFrom: "billing_centers" };

/** With the consumption tax (liquors and wine): Nacional or Costa above 0. */
const CONSUMPTION_TAX_FILTER: DropdownFilter = { param: "has_consumption_tax", text: FILTER_TEXTS.consumptionTax };

export interface CommercialMasterDef {
  key: CommercialMasterKey;
  name: string;
  icon: LucideIcon;
  endpoint: string;
  description: string;
  /**
   * The parameter the search box sends. When a column filters the same parameter, the box and
   * that header are one filter: typing in one shows in the other. Its words are in `MASTER_TEXTS`.
   */
  searchParam: string;
  filters: DropdownFilter[];
  /** Fields that together identify a row; NIT alone repeats per branch. */
  rowKey: string[];
  columns: MasterColumn[];
}

/**
 * The general masters of the standard, in menu order: the same keys as the
 * API's `GENERAL_MASTERS`. Which ones an area lists is set per area in
 * Módulos por área (see `commercialMastersFor`). The route segment, the
 * endpoint and the columns live here so the table and the navigation cannot
 * drift apart. A new general master is added here and in the API's standard.
 */
export const COMMERCIAL_MASTERS: CommercialMasterDef[] = [
  {
    key: "proveedores-comerciales",
    name: "Proveedores comerciales",
    icon: Factory,
    endpoint: "/commercial/suppliers",
    description: "Proveedores con los que se negocia, con sus productos y los NIT que los respaldan.",
    // The reference: the box and the Código header are one filter.
    searchParam: "code",
    filters: [STATE_FILTER],
    rowKey: ["code"],
    columns: [
      { key: "code", label: "Código", kind: "mono", filter: { param: "code", mode: "prefix" } },
      { key: "name", label: "Nombre", filter: { param: "name", mode: "words" } },
      { key: "is_active", label: "Estado", kind: "active" },
      { key: "product_count", label: "Productos", kind: "count" },
      { key: "active_product_count", label: "Activos", kind: "count" },
      // Any of the supplier's NITs, dots and check digit aside (API).
      { key: "nits", label: "NIT", kind: "nits", filter: { param: "nit_prefix", mode: "prefix" } },
    ],
  },
  {
    key: "proveedores-legales",
    name: "Proveedores legales",
    icon: Building,
    endpoint: "/commercial/legal-suppliers",
    description: "Terceros proveedores a quienes se les factura y paga, una fila por sucursal.",
    // The reference: the box and the NIT header are one filter.
    searchParam: "nit_prefix",
    filters: [STATE_FILTER],
    rowKey: ["nit", "branch_id"],
    columns: [
      // Dots and a check digit after a dash are ignored (API).
      { key: "nit", label: "NIT", kind: "mono", filter: { param: "nit_prefix", mode: "prefix" } },
      { key: "branch_id", label: "Sucursal", kind: "mono" },
      { key: "legal_name", label: "Razón social", filter: { param: "legal_name", mode: "words" } },
      { key: "branch_name", label: "Nombre de sucursal" },
      { key: "supplier_class", label: "Clase" },
      { key: "supplier_type", label: "Tipo" },
      { key: "city", label: "Ciudad" },
      { key: "payment_condition", label: "Condición de pago" },
      { key: "state", label: "Estado del tercero" },
      { key: "branch_state", label: "Estado de sucursal" },
      { key: "is_active", label: "Activo", kind: "active" },
    ],
  },
  {
    key: "clientes",
    name: "Clientes",
    icon: Users,
    endpoint: "/commercial/customers",
    description: "Clientes con su canal, unidad de negocio y vendedor, una fila por sucursal.",
    // The reference: the box and the NIT header are one filter.
    searchParam: "nit_prefix",
    filters: [STATE_FILTER, CHANNEL_FILTER, BILLING_CENTER_FILTER],
    rowKey: ["nit", "branch_id"],
    columns: [
      // Dots and a check digit after a dash are ignored (API).
      { key: "nit", label: "NIT", kind: "mono", filter: { param: "nit_prefix", mode: "prefix" } },
      { key: "branch_id", label: "Sucursal", kind: "mono" },
      { key: "legal_name", label: "Razón social", filter: { param: "legal_name", mode: "words" } },
      { key: "branch_name", label: "Nombre de sucursal", filter: { param: "branch_name", mode: "words" } },
      { key: "establishment_name", label: "Establecimiento", filter: { param: "establishment_name", mode: "words" } },
      { key: "channel", label: "Canal" },
      { key: "business_unit", label: "Unidad de negocio" },
      { key: "business_group", label: "Grupo" },
      { key: "billing_center", label: "Centro de facturación" },
      { key: "logistics_zone", label: "Zona logística" },
      { key: "department", label: "Departamento" },
      { key: "city", label: "Ciudad" },
      // Was a box of its own beside the search; now its header, like the other names.
      { key: "salesperson_name", label: "Vendedor", filter: { param: "salesperson", mode: "words" } },
      { key: "is_active", label: "Activo", kind: "active" },
    ],
  },
  {
    key: "productos",
    name: "Productos",
    icon: Boxes,
    endpoint: "/commercial/products",
    description: "Catálogo de productos con su proveedor comercial, marca y clasificación.",
    // The reference: the box and the SKU header are one filter, so digits never match a description.
    searchParam: "sku",
    filters: [STATE_FILTER, MARGIN_FILTER, SUPPLIER_FILTER, CATEGORY_FILTER, CONSUMPTION_TAX_FILTER],
    rowKey: ["sku"],
    columns: [
      { key: "sku", label: "SKU", kind: "sku", filter: { param: "sku", mode: "prefix" } },
      { key: "description", label: "Descripción", filter: { param: "description", mode: "words" } },
      { key: "is_active", label: "Activo", kind: "active" },
      // Who JDH buys it from, by name; the manufacturer stays further on.
      { key: "commercial_supplier_name", label: "Proveedor", kind: "supplier" },
      // The margins sit next to the description: they are what this view is for.
      { key: "margin_list", label: "Food Service", kind: "pct" },
      { key: "margin_wholesale", label: "Mayoristas", kind: "pct" },
      { key: "margin_mass_food", label: "Masivo Food", kind: "pct" },
      { key: "margin_market", label: "Market Apartadó", kind: "pct" },
      { key: "margin_employee", label: "Margen Empleado JDH", kind: "pct" },
      { key: "vat_pct", label: "IVA", kind: "points" },
      // The consumption tax on liquors and wine, per unit; the quoter uses them when the list has none of its own.
      { key: "liquor_tax", label: "Impuesto al consumo Nacional", kind: "money" },
      { key: "liquor_tax_coast", label: "Impuesto al consumo Costa", kind: "money" },
      { key: "liquor_tax_group", label: "Grupo impositivo", kind: "tax_group" },
      { key: "supplier_sku", label: "SKU del proveedor", kind: "mono", filter: { param: "supplier_sku", mode: "prefix" } },
      { key: "manufacturer", label: "Fabricante" },
      { key: "brand", label: "Marca" },
      { key: "category", label: "Categoría" },
      { key: "subcategory", label: "Subcategoría" },
      { key: "product_line", label: "Línea" },
      // 1 when SIESA has it empty or in 0; null only for services, which this master no longer lists (API #229).
      { key: "pack_factor", label: "Unidad de empaque", kind: "count" },
      { key: "inventory_unit", label: "Unidad" },
      // A full EAN brings one row.
      { key: "main_barcode", label: "Código de barras", kind: "mono", filter: { param: "barcode", mode: "prefix" } },
    ],
  },
];

/**
 * The general masters an area's Maestros module lists, in the order the API
 * gives them: `masters` of the area in GET /areas (from `PUT /areas/{slug}/modules/maestros`).
 * A key the UI has no screen for is skipped.
 */
export function commercialMastersFor(masters: readonly string[]): CommercialMasterDef[] {
  return masters.flatMap((key) => COMMERCIAL_MASTERS.find((master) => master.key === key) ?? []);
}

export function findCommercialMaster(key: string): CommercialMasterDef | undefined {
  return COMMERCIAL_MASTERS.find((master) => master.key === key);
}

export const MASTERS_SEGMENT = "maestros";
