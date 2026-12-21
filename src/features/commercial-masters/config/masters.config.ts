import { Boxes, Building, Factory, Users, type LucideIcon } from "lucide-react";

import type { CommercialMasterKey } from "../types/commercial-master.types";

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
}

/** A dropdown that sends one query parameter; empty means no filter. */
export interface DropdownFilter {
  param: string;
  ariaLabel: string;
  allLabel: string;
  options: { value: string; label: string }[];
  /**
   * Options that come from the API instead of `options`: the products' suppliers and categories
   * (`GET /commercial/products/options`), the customers' channels and billing centers
   * (`GET /commercial/customers/options`). Long lists, so the dropdown takes a search box.
   */
  optionsFrom?: "suppliers" | "categories" | "channels" | "billing_centers";
  /**
   * A checklist instead of a dropdown: the parameter repeats once per ticked value and brings any
   * of them. Nothing ticked, or every one, sends nothing.
   */
  multiple?: { label: string; allWord: "todos" | "todas" };
}

/** A second search box for one field, apart from the general one; debounced like it. */
export interface FieldSearch {
  param: string;
  placeholder: string;
  ariaLabel: string;
}

/** `is_active` on every master. For customers and legal suppliers, active means the third party and the branch are. */
const STATE_FILTER: DropdownFilter = {
  param: "is_active",
  ariaLabel: "Filtrar por estado",
  allLabel: "Todos los estados",
  options: [
    { value: "true", label: "Activos" },
    { value: "false", label: "Inactivos" },
  ],
};

/** «Todos», the default, sends no `has_margin`. */
const MARGIN_FILTER: DropdownFilter = {
  param: "has_margin",
  ariaLabel: "Filtrar por margen",
  allLabel: "Todos",
  options: [
    { value: "true", label: "Con margen" },
    { value: "false", label: "Sin margen" },
  ],
};

const SUPPLIER_FILTER: DropdownFilter = {
  param: "commercial_supplier_code",
  ariaLabel: "Filtrar por proveedor",
  allLabel: "Todos los proveedores",
  options: [],
  optionsFrom: "suppliers",
};

/** Several at once (API #208): `?category=A&category=B` brings any of them. */
const CATEGORY_FILTER: DropdownFilter = {
  param: "category",
  ariaLabel: "Filtrar por categoría",
  allLabel: "Todas las categorías",
  options: [],
  optionsFrom: "categories",
  multiple: { label: "Categorías", allWord: "todas" },
};

/** The customers' channel, by its name. */
const CHANNEL_FILTER: DropdownFilter = {
  param: "channel",
  ariaLabel: "Filtrar por canal",
  allLabel: "Todos los canales",
  options: [],
  optionsFrom: "channels",
};

/** The customers' billing operation center, by its code, shown with its name (API #208). */
const BILLING_CENTER_FILTER: DropdownFilter = {
  param: "billing_center_code",
  ariaLabel: "Filtrar por C.O. de facturación",
  allLabel: "Todos los C.O.",
  options: [],
  optionsFrom: "billing_centers",
};

/** The salesperson's name: its words in any order, accents aside (API #208). */
const SALESPERSON_SEARCH: FieldSearch = {
  param: "salesperson",
  placeholder: "Buscar por vendedor",
  ariaLabel: "Buscar clientes por el nombre del vendedor",
};

/** With the consumption tax (liquors and wine): Nacional or Costa above 0. */
const CONSUMPTION_TAX_FILTER: DropdownFilter = {
  param: "has_consumption_tax",
  ariaLabel: "Filtrar por impuesto al consumo",
  allLabel: "Con y sin impuesto al consumo",
  options: [
    { value: "true", label: "Con impuesto al consumo" },
    { value: "false", label: "Sin impuesto al consumo" },
  ],
};

export interface CommercialMasterDef {
  key: CommercialMasterKey;
  name: string;
  icon: LucideIcon;
  endpoint: string;
  description: string;
  searchPlaceholder: string;
  filters: DropdownFilter[];
  fieldSearch?: FieldSearch;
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
    searchPlaceholder: "Buscar por código o nombre",
    filters: [STATE_FILTER],
    rowKey: ["code"],
    columns: [
      { key: "code", label: "Código", kind: "mono" },
      { key: "name", label: "Nombre" },
      { key: "is_active", label: "Estado", kind: "active" },
      { key: "product_count", label: "Productos", kind: "count" },
      { key: "active_product_count", label: "Activos", kind: "count" },
      { key: "nits", label: "NIT", kind: "nits" },
    ],
  },
  {
    key: "proveedores-legales",
    name: "Proveedores legales",
    icon: Building,
    endpoint: "/commercial/legal-suppliers",
    description: "Terceros proveedores a quienes se les factura y paga, una fila por sucursal.",
    searchPlaceholder: "Buscar por NIT o razón social",
    filters: [STATE_FILTER],
    rowKey: ["nit", "branch_id"],
    columns: [
      { key: "nit", label: "NIT", kind: "mono" },
      { key: "branch_id", label: "Sucursal", kind: "mono" },
      { key: "legal_name", label: "Razón social" },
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
    searchPlaceholder: "Buscar por NIT, razón social o establecimiento",
    filters: [STATE_FILTER, CHANNEL_FILTER, BILLING_CENTER_FILTER],
    fieldSearch: SALESPERSON_SEARCH,
    rowKey: ["nit", "branch_id"],
    columns: [
      { key: "nit", label: "NIT", kind: "mono" },
      { key: "branch_id", label: "Sucursal", kind: "mono" },
      { key: "legal_name", label: "Razón social" },
      { key: "branch_name", label: "Nombre de sucursal" },
      { key: "establishment_name", label: "Establecimiento" },
      { key: "channel", label: "Canal" },
      { key: "business_unit", label: "Unidad de negocio" },
      { key: "business_group", label: "Grupo" },
      { key: "billing_center", label: "Centro de facturación" },
      { key: "logistics_zone", label: "Zona logística" },
      { key: "department", label: "Departamento" },
      { key: "city", label: "Ciudad" },
      { key: "salesperson_name", label: "Vendedor" },
      { key: "is_active", label: "Activo", kind: "active" },
    ],
  },
  {
    key: "productos",
    name: "Productos",
    icon: Boxes,
    endpoint: "/commercial/products",
    description: "Catálogo de productos con su proveedor comercial, marca y clasificación.",
    searchPlaceholder: "Buscar por SKU, descripción o código de barras",
    filters: [STATE_FILTER, MARGIN_FILTER, SUPPLIER_FILTER, CATEGORY_FILTER, CONSUMPTION_TAX_FILTER],
    rowKey: ["sku"],
    columns: [
      { key: "sku", label: "SKU", kind: "sku" },
      { key: "description", label: "Descripción" },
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
      { key: "supplier_sku", label: "SKU del proveedor", kind: "mono" },
      { key: "manufacturer", label: "Fabricante" },
      { key: "brand", label: "Marca" },
      { key: "category", label: "Categoría" },
      { key: "subcategory", label: "Subcategoría" },
      { key: "product_line", label: "Línea" },
      // 1 when SIESA has it empty or in 0; null only for services, which this master no longer lists (API #229).
      { key: "pack_factor", label: "Unidad de empaque", kind: "count" },
      { key: "inventory_unit", label: "Unidad" },
      { key: "main_barcode", label: "Código de barras", kind: "mono" },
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
