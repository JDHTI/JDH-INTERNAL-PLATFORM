import {
  Activity,
  AppWindow,
  ArrowLeftRight,
  BadgeDollarSign,
  BadgePercent,
  Banknote,
  BarChart3,
  BellRing,
  Blocks,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Contact,
  MapPin,
  UserCog,
  Calculator,
  CalendarCheck,
  CalendarClock,
  ChartNoAxesCombined,
  ClipboardCheck,
  ClipboardList,
  ClipboardPen,
  Database,
  FileCheck,
  FileSpreadsheet,
  FileWarning,
  FolderKanban,
  FolderOpen,
  Gauge,
  PackageX,
  Percent,
  Truck,
  GraduationCap,
  HandCoins,
  Handshake,
  History,
  Hourglass,
  KeyRound,
  LayoutDashboard,
  Laptop,
  LifeBuoy,
  ListChecks,
  ListOrdered,
  ListRestart,
  MessageSquareWarning,
  PackageCheck,
  PackageSearch,
  Palette,
  ReceiptText,
  RefreshCcw,
  School,
  Settings,
  Target,
  TrendingUp,
  ShieldCheck,
  SlidersHorizontal,
  ThumbsUp,
  UserRoundCheck,
  Users,
  Warehouse,
  Workflow,
  type LucideIcon,
} from "lucide-react";

import {
  COMMERCIAL_MASTERS,
  MASTERS_SEGMENT,
  commercialMastersFor,
} from "@/features/commercial-masters/config/masters.config";

/** Data warehouse monitoring: its summary and the pages under it. */
export const DWH_SEGMENT = "datawarehouse";

/** The general board: the applications and the data warehouse on one screen. */
export const BOARD_SEGMENT = "monitoreo";

/** Monitored applications, and each one's page under it. */
export const APPS_SEGMENT = "aplicativos";

/**
 * Supplier support requests. Whether the page is the review tray or the
 * person's own requests comes from GET /supplier-supports/permissions.
 */
export const SUPPORT_REQUESTS_SEGMENT = "solicitudes-apoyos";

/** The month's supplier support settlement (features/support-settlements); BI only. */
export const SUPPORT_SETTLEMENTS_SEGMENT = "liquidacion-apoyos";

/** The quoter's cost rules in one place, edited by BI with their history (features/cost-settings). */
export const COST_SETTINGS_SEGMENT = "ajuste-costos";

/** Each product's margin from its supplier's margin by channel and the exceptions (features/margin-rules, API #222). */
export const MARGIN_RULES_SEGMENT = "ajuste-margenes";

/** Sales, margin and customers by sales rep against the month's budget (features/commercial-budget). */
export const COMMERCIAL_BUDGET_SEGMENT = "presupuesto-comercial";

/** The month's sales behind that budget, by customer, supplier and product (features/sales-tracking). */
export const SALES_TRACKING_SEGMENT = "seguimiento-ventas";

/** The rep master upload to the DWH, moved from the supplier platform (features/commercial-budget). */
export const VENDOR_MASTER_SEGMENT = "maestro-vendedores";

/** Who covers which salespeople, and the classifications that say how much each person sees (features/customer-delegations). */
export const CUSTOMER_DELEGATIONS_SEGMENT = "delegacion-clientes";

/** Prospects on the map, commercial zones and visit routes (features/commercial-map). */
export const COMMERCIAL_MAP_SEGMENT = "mapa-comercial";

/** The P.04.F.02 action plan matrix. A responsible from another area reaches theirs by /mis-planes-de-accion. */
export const ACTION_PLANS_SEGMENT = "planes-accion";

/** The area's training routes, followed by its people at /induccion (features/training). */
export const TRAINING_SEGMENT = "formacion";

/** Every area's training routes in one place, for whoever is in charge of training. On in TI to begin with. */
export const TRAINING_ADMIN_SEGMENT = "gestion-formacion";

/** BI's business rules, read from the API's Markdown (features/business-rules). */
export const BUSINESS_RULES_SEGMENT = "reglas-negocio";

/**
 * The SIG's formats filled from the phone (features/sig-formats). On in SST and Ambiental; its
 * pages are the ones GET /formats?area= lists for each area, so the sidebar fills them in
 * (`dynamicPages`).
 */
export const SIG_FORMATS_SEGMENT = "formatos";

/** Platform administration is a TI module, not a third place outside the workspace. */
export const ADMIN_AREA_SLUG = "ti";
export const ADMIN_SEGMENT = "administracion";
export const ADMIN_PATH = `/${ADMIN_AREA_SLUG}/${ADMIN_SEGMENT}`;

export const ADMIN_SECTIONS = [
  { key: "areas", name: "Áreas y equipos", icon: Users },
  { key: "modulos", name: "Módulos por área", icon: Blocks },
  { key: "usuarios", name: "Usuarios de la plataforma", icon: UserCog },
  { key: "directorio", name: "Directorio de empleados", icon: Contact },
  { key: "sedes", name: "Sedes", icon: MapPin },
  { key: "vendedores", name: "Vendedores", icon: BriefcaseBusiness },
  { key: "maestros", name: "Maestros", icon: Database },
  // TEMPORARY (API #198): sends a test notice to an area. Remove this entry, its
  // branch in admin-manager.tsx, its page and `features/notifications/components/test-notice-form.tsx`.
  { key: "notificaciones", name: "Notificaciones de prueba", icon: BellRing },
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number]["key"];

/*
 * Areas themselves come from the API (features/areas), and so does which
 * modules each one has switched on (`my_modules`). This file keeps what the
 * API does not know about: how each module looks in the navigation, the
 * area-specific rows that are not API modules, and the utility links.
 */

/**
 * Sidebar order, top to bottom. Each area's own modules come first; «Operación» and
 * «Documentación» close the list as the system's modules, the ones no area asked for
 * (Proyectos, Gestor documental), with Documentación last (BI, 2026-12-15). A section
 * shows in an area only while one of its modules is visible there (`visibleModules`):
 * switching Actualización de listas on for another area brings «Listas de precios» with it.
 */
export const MODULE_CATEGORIES = [
  // The SIG's formats (2026-12-10): Formatos › Inspecciones › Extintores, with Calidad's PQRSF,
  // action plans and audits (2026-12-15). Other processes of the SIG join as the API adds them.
  "Sistema de gestión",
  // Quoting a customer and checking its orders (decided 2026-11-25).
  "Cotización y pedidos",
  // The list engine: a list update and the 14 main lists.
  "Listas de precios",
  // The rules the cost and the margin are calculated with, and the margin exception requests.
  // «Solicitudes y costos» until 2026-12-17, when Ajuste de márgenes joined it.
  "Márgenes y criterios",
  // The sales force: each rep's month against its budget, and the rep master (2026-11-26).
  "Gestión comercial",
  // Abastecimiento's purchase cost control: four views, each with its own key.
  "Costos",
  // Abastecimiento's service level, out of the area's Power BI board: the pending lines and the board (2026-11-26).
  "Nivel de servicio",
  // The suppliers' service level (2026-12-03), its own section (2026-12-07): its items keep the
  // general names (Nivel de servicio, Novedades de entrega, Tablero) and the section says whose.
  "Nivel de servicio proveedores",
  // Stock against sales (2026-12-07): Inventarios first, Ventas y márgenes next. Not under Maestros:
  // each one is a module with its own permission.
  "Ventas e inventarios",
  // Areas whose rows sat under «Operación» until it became the system's section (2026-12-15).
  "Soporte TI",
  "Tesorería",
  "Cartera",
  "Contabilidad",
  "Mercadeo",
  "Reportes",
  "Monitoreo",
  // The supplier supports and what each supplier owes for them in the month.
  "Apoyos proveedores",
  "Maestros generales",
  // Not "Configuración": that label already belongs to the platform-wide
  // utility link in the footer, and two different things under one word in
  // the same sidebar is a coin toss for the user.
  "Administración",
  // The system's modules, last in every area.
  "Operación",
  "Documentación",
] as const;

export type ModuleCategory = (typeof MODULE_CATEGORIES)[number];

export interface ModuleSubItem {
  id: string;
  name: string;
  path: string;
  icon: LucideIcon;
  /** Only shown to the module's managers; the page itself enforces it too. */
  managerOnly?: boolean;
  /** Shows a live count beside the label; the sidebar knows how to fetch each kind. */
  badge?: "feedback-unread";
  /** A general master's page: listed only when the area's `masters` includes it. */
  generalMaster?: string;
  /** Heading the page sits under in the module's tray («Inspecciones»). */
  group?: string;
}

export interface ModuleItem {
  id: string;
  name: string;
  path: string;
  areaSlug: string;
  category: ModuleCategory;
  icon: LucideIcon;
  /**
   * False renders the module as a disabled "Próximamente" row instead of a
   * link. A nav item must never point at a route that does not exist.
   */
  available: boolean;
  /** Pages under the module; they turn its row into an expandable one. */
  subItems?: ModuleSubItem[];
  /**
   * False when the module has no screen at its own path: its row only opens
   * and closes its pages, and nothing links to `path`. Defaults to true, so a
   * module with pages that also has a landing screen needs no flag.
   */
  hasPage?: boolean;
  /** Only platform administrators see the row; the pages enforce it too. */
  adminOnly?: boolean;
  /**
   * The sidebar lists the row right under «Resumen del área», in the top block, instead of in
   * its category's group. The category still names it in the search and the area overview.
   */
  pinned?: boolean;
  /**
   * API module key (`GET /permissions/catalog`). Shown and opened only when
   * the area has it switched on and the person's role grants it; absent
   * means a row of this area alone, open to every member.
   */
  permission?: string;
  /**
   * Pages that come from the API, not from this file: the sidebar fills `subItems` with them
   * (`sig-formats`: one page per format of GET /formats).
   */
  dynamicPages?: "sig-formats";
}

/**
 * The modules of an area the person may see: the ones `my_modules` lists
 * (switched on in the area and granted by the role), the area's own rows, and
 * administration for admins. Unavailable rows stay as "Próximamente". Maestros
 * keeps only the general masters the area lists (`masters`), in that order, and
 * leaves the menu when it lists none.
 */
export function visibleModules(
  area: { slug: string; myModules: Record<string, string>; masters: readonly string[] },
  isAdmin: boolean
): ModuleItem[] {
  return getModulesByArea(area.slug)
    .filter(
      (module) =>
        (!module.adminOnly || isAdmin) &&
        (module.permission === undefined || module.permission in area.myModules)
    )
    .flatMap((module) => {
      if (!module.subItems?.some((item) => item.generalMaster)) return [module];
      const pages = commercialMastersFor(area.masters).flatMap(
        (master) => module.subItems?.find((item) => item.generalMaster === master.key) ?? []
      );
      return pages.length > 0 ? [{ ...module, subItems: pages }] : [];
    });
}

/** Slugs the UI routes itself, so an area can never take them. */
export const UI_RESERVED_SLUGS = ["workspace", "login", "api", "completar-perfil", "sig"] as const;

/**
 * Whether the route is the module's own screen or a page under it. A module
 * with no screen of its own matches only its pages. When modules nest, use
 * `activeModuleId`, which picks the most specific one.
 */
export function isModuleActive(module: ModuleItem, pathname: string): boolean {
  if (module.hasPage === false) return pathname.startsWith(`${module.path}/`);
  return pathname === module.path || pathname.startsWith(`${module.path}/`);
}

/**
 * The module a route belongs to: the one whose path is the route or a prefix of
 * it, and the longest such path when several match. A page under a module (a
 * file opened from the order validator, say) keeps that module selected, while
 * a module nested under another one's path selects itself, not its parent.
 */
export function activeModuleId(modules: ModuleItem[], pathname: string): string | null {
  let best: ModuleItem | null = null;
  for (const candidate of modules) {
    const matches = pathname === candidate.path || pathname.startsWith(`${candidate.path}/`);
    if (matches && (best === null || candidate.path.length > best.path.length)) best = candidate;
  }
  return best?.id ?? null;
}

/** Where a link to the module goes: its own screen, or its first page when it has none. */
export function moduleHref(module: ModuleItem): string {
  if (module.hasPage === false) return module.subItems?.[0]?.path ?? module.path;
  return module.path;
}

/**
 * Rows that belong to one area and are not API modules: TI's support and
 * administration, and the "Próximamente" placeholders that show the shape
 * each area will take.
 */
const AREA_ROWS: ModuleItem[] = [
  // ── TI ──
  {
    id: "ti-soporte",
    name: "Solicitudes de soporte",
    path: "/ti/soporte",
    areaSlug: "ti",
    category: "Soporte TI",
    icon: LifeBuoy,
    // Also where the header's help icon links, so it can't be a 404 (R-24).
    available: true,
  },
  {
    id: "ti-equipos",
    name: "Inventario de equipos",
    path: "/ti/equipos",
    areaSlug: "ti",
    category: "Soporte TI",
    icon: Laptop,
    available: false,
  },
  {
    id: "ti-accesos",
    name: "Accesos y permisos",
    path: "/ti/accesos",
    areaSlug: "ti",
    category: "Administración",
    icon: KeyRound,
    available: false,
  },
  {
    id: "ti-administracion",
    name: "Administración",
    path: ADMIN_PATH,
    areaSlug: ADMIN_AREA_SLUG,
    category: "Administración",
    icon: ShieldCheck,
    available: true,
    adminOnly: true,
    // The sections are the module; there is no landing screen above them.
    hasPage: false,
    subItems: ADMIN_SECTIONS.map((section) => ({
      id: `ti-administracion-${section.key}`,
      name: section.name,
      path: `${ADMIN_PATH}/${section.key}`,
      icon: section.icon,
    })),
  },

  // ── Calidad ──
  {
    id: "calidad-auditorias",
    name: "Auditorías",
    path: "/calidad/auditorias",
    areaSlug: "calidad",
    category: "Sistema de gestión",
    icon: ClipboardList,
    available: false,
  },

  // ── Tesorería ──
  {
    id: "tesoreria-pagos",
    name: "Pagos a proveedores",
    path: "/tesoreria/pagos",
    areaSlug: "tesoreria",
    category: "Tesorería",
    icon: Banknote,
    available: false,
  },
  {
    id: "tesoreria-conciliacion",
    name: "Conciliación bancaria",
    path: "/tesoreria/conciliacion",
    areaSlug: "tesoreria",
    category: "Tesorería",
    icon: ArrowLeftRight,
    available: false,
  },
  {
    id: "tesoreria-flujo",
    name: "Flujo de caja",
    path: "/tesoreria/flujo-de-caja",
    areaSlug: "tesoreria",
    category: "Reportes",
    icon: TrendingUp,
    available: false,
  },

  // ── Cartera ──
  {
    id: "cartera-cxc",
    name: "Cuentas por cobrar",
    path: "/cartera/cuentas-por-cobrar",
    areaSlug: "cartera",
    category: "Cartera",
    icon: ReceiptText,
    available: false,
  },
  {
    id: "cartera-acuerdos",
    name: "Acuerdos de pago",
    path: "/cartera/acuerdos",
    areaSlug: "cartera",
    category: "Cartera",
    icon: Handshake,
    available: false,
  },
  {
    id: "cartera-edades",
    name: "Edades de cartera",
    path: "/cartera/edades",
    areaSlug: "cartera",
    category: "Reportes",
    icon: CalendarClock,
    available: false,
  },

  // ── Mercadeo ──
  {
    id: "mercadeo-campanas",
    name: "Campañas",
    path: "/mercadeo/campanas",
    areaSlug: "mercadeo",
    category: "Mercadeo",
    icon: Target,
    available: false,
  },
  {
    id: "mercadeo-pop",
    name: "Material POP",
    path: "/mercadeo/material-pop",
    areaSlug: "mercadeo",
    category: "Mercadeo",
    icon: Palette,
    available: false,
  },

  // ── Contabilidad ──
  {
    id: "contabilidad-causacion",
    name: "Causación",
    path: "/contabilidad/causacion",
    areaSlug: "contabilidad",
    category: "Contabilidad",
    icon: BookOpen,
    available: false,
  },
  {
    id: "contabilidad-cierres",
    name: "Cierres mensuales",
    path: "/contabilidad/cierres",
    areaSlug: "contabilidad",
    category: "Contabilidad",
    icon: CalendarCheck,
    available: false,
  },
  {
    id: "contabilidad-activos",
    name: "Activos fijos",
    path: "/contabilidad/activos-fijos",
    areaSlug: "contabilidad",
    category: "Maestros generales",
    icon: Building2,
    available: false,
  },
];

type ModuleTemplate = Omit<ModuleItem, "id" | "path" | "areaSlug" | "subItems"> & {
  key: string;
  /** Path under the area; the module key when absent. */
  segment?: string;
  subItems?: (base: string, areaSlug: string) => ModuleSubItem[];
};

/**
 * Every API module, in sidebar order. An administrator switches each one on
 * in any area (`/ti/administracion/modulos`), so they are generated for every
 * slug and `my_modules` decides which ones show. `key` doubles as the row id
 * suffix; `permission` is the API key, shared by the two monitoring rows.
 */
const MODULE_TEMPLATES: ModuleTemplate[] = [
  { key: "proyectos", name: "Proyectos", category: "Operación", icon: FolderKanban, available: true, permission: "proyectos" },
  {
    key: "cotizador",
    name: "Cotizador",
    category: "Cotización y pedidos",
    icon: Calculator,
    available: true,
    permission: "cotizador",
  },
  {
    key: "actualizacion-listas",
    name: "Actualización de listas",
    category: "Listas de precios",
    icon: ListRestart,
    available: true,
    permission: "actualizacion-listas",
  },
  {
    // Locked to BI in the API's catalog: it only ever reaches BI's `my_modules`.
    key: "listas-principales",
    name: "Listas principales",
    category: "Listas de precios",
    icon: ListOrdered,
    available: true,
    permission: "listas-principales",
  },
  {
    // On by default in BI, not locked: the factors and branch rules the quoter costs with. Named
    // «Ajuste de criterios» since 2026-12-09, as it will hold more rules; key and route stay.
    key: COST_SETTINGS_SEGMENT,
    name: "Ajuste de criterios",
    category: "Márgenes y criterios",
    icon: SlidersHorizontal,
    available: true,
    permission: "ajuste-costos",
  },
  {
    // On by default in BI (API #222): each product's margin from its supplier's margin by channel and the exceptions.
    key: MARGIN_RULES_SEGMENT,
    name: "Ajuste de márgenes",
    category: "Márgenes y criterios",
    icon: Percent,
    available: true,
    permission: "ajuste-margenes",
  },
  {
    key: "validador-pedidos",
    name: "Validador de pedidos",
    category: "Cotización y pedidos",
    icon: ClipboardCheck,
    available: true,
    permission: "validador-pedidos",
  },
  {
    key: SUPPORT_REQUESTS_SEGMENT,
    name: "Excepciones de margen",
    category: "Márgenes y criterios",
    icon: ClipboardList,
    available: true,
    permission: "solicitudes-apoyos",
  },
  {
    // On by default in BI and Comercial; the API answers each person with the reps of their scope.
    key: COMMERCIAL_BUDGET_SEGMENT,
    name: "Presupuesto comercial",
    category: "Gestión comercial",
    icon: Target,
    available: true,
    permission: "presupuesto-comercial",
  },
  {
    // On by default in BI and Comercial, for every member with a role; read only (API #237).
    key: SALES_TRACKING_SEGMENT,
    name: "Seguimiento de ventas",
    category: "Gestión comercial",
    icon: ChartNoAxesCombined,
    available: true,
    permission: "seguimiento-ventas",
  },
  {
    // On by default in BI: the upload writes straight to the DWH through dwh-platform.
    key: VENDOR_MASTER_SEGMENT,
    name: "Maestro de vendedores",
    category: "Gestión comercial",
    icon: BriefcaseBusiness,
    available: true,
    permission: "maestro-vendedores",
  },
  {
    // On by default in BI and Comercial: supernumeraries, replacements and the call center see other sellers' customers.
    key: CUSTOMER_DELEGATIONS_SEGMENT,
    name: "Delegación de clientes",
    category: "Gestión comercial",
    icon: UserRoundCheck,
    available: true,
    permission: "delegacion-clientes",
  },
  {
    key: COMMERCIAL_MAP_SEGMENT,
    name: "Mapa comercial",
    category: "Gestión comercial",
    icon: MapPin,
    available: true,
    permission: "mapa-comercial",
  },
  {
    key: "pqrsf",
    name: "PQRSF",
    category: "Sistema de gestión",
    icon: MessageSquareWarning,
    available: true,
    permission: "pqrsf",
    subItems: (base, slug) => [
      {
        id: `${slug}-pqrsf-sugerencias`,
        name: "Sugerencias y felicitaciones",
        path: `${base}/sugerencias`,
        icon: ThumbsUp,
        managerOnly: true,
        badge: "feedback-unread",
      },
      { id: `${slug}-pqrsf-oportunidades`, name: "Oportunidades de mejora", path: `${base}/oportunidades-mejora`, icon: FileCheck },
      { id: `${slug}-pqrsf-historial`, name: "Historial", path: `${base}/historial`, icon: History, managerOnly: true },
      { id: `${slug}-pqrsf-configuracion`, name: "Configuración", path: `${base}/configuracion`, icon: Settings, managerOnly: true },
    ],
  },
  {
    key: ACTION_PLANS_SEGMENT,
    name: "Planes de acción",
    category: "Sistema de gestión",
    icon: ListChecks,
    available: true,
    permission: "planes-accion",
    subItems: (base, slug) => [
      { id: `${slug}-planes-accion-indicadores`, name: "Indicadores", path: `${base}/indicadores`, icon: BarChart3 },
    ],
  },
  {
    // On in SST (API #184) and Ambiental (API #253), each with its own formats. `gestion-formatos`
    // has no row: the history loads and the original sheets hang from each format, for whoever
    // its `can_manage` lets manage it.
    key: SIG_FORMATS_SEGMENT,
    name: "Formatos",
    category: "Sistema de gestión",
    // A sheet being filled in; ClipboardCheck is the order validator's.
    icon: ClipboardPen,
    available: true,
    permission: "formatos",
    dynamicPages: "sig-formats",
  },
  { key: "analisis-entradas", name: "Análisis de entradas", category: "Costos", icon: PackageSearch, available: true, permission: "analisis-entradas" },
  { key: "novedades-compras", name: "Novedades y notas crédito", category: "Costos", icon: FileWarning, available: true, permission: "novedades-compras" },
  // The supplier's MAESTRA, its upload or a typed request, and their review.
  { key: "alzas-proveedor", name: "Alzas de proveedor", category: "Costos", icon: FileSpreadsheet, available: true, permission: "alzas-proveedor" },
  {
    // The increase history and its analysis, the same ones BI keeps under Maestros > Productos.
    key: "acumulado-alzas",
    name: "Acumulado de alzas",
    category: "Costos",
    icon: TrendingUp,
    available: true,
    permission: "acumulado-alzas",
  },
  // Abastecimiento's own criteria for Costos (2026-12-09): the entries' novelty threshold, for now.
  { key: "configuracion-costos", name: "Ajuste de criterios", category: "Costos", icon: SlidersHorizontal, available: true, permission: "configuracion-costos" },
  // The fulfilled orders' lines with something undispatched, each with its reason.
  { key: "pendientes-pedidos", name: "Pendientes de pedidos", category: "Nivel de servicio", icon: ClipboardList, available: true, permission: "pendientes-pedidos" },
  { key: "nivel-servicio", name: "Nivel de servicio", category: "Nivel de servicio", icon: Gauge, available: true, permission: "nivel-servicio" },
  // The suppliers' side (2026-12-03): purchase orders delivered on time and complete, by line and by order.
  {
    key: "nivel-servicio-proveedores",
    name: "Nivel de servicio",
    category: "Nivel de servicio proveedores",
    icon: Truck,
    available: true,
    permission: "nivel-servicio-proveedores",
  },
  {
    key: "novedades-entrega-proveedores",
    name: "Novedades de entrega",
    category: "Nivel de servicio proveedores",
    icon: PackageX,
    available: true,
    permission: "novedades-entrega-proveedores",
  },
  // Their board (2026-12-04): the six cards, OTIF by C.O. and the tables that filter it; read only.
  { key: "tablero-proveedores", name: "Tablero", category: "Nivel de servicio proveedores", icon: BarChart3, available: true, permission: "tablero-proveedores" },
  // Each C.O.'s stock today against the cost of its sales; read only, on by default in BI and Abastecimiento.
  { key: "inventarios", name: "Inventarios", category: "Ventas e inventarios", icon: Warehouse, available: true, permission: "inventarios" },
  // What the purchase orders still owe, and what came in less what went back (2026-12-07); read only.
  { key: "odc-pendientes", name: "ODC pendientes", category: "Ventas e inventarios", icon: Hourglass, available: true, permission: "odc-pendientes" },
  { key: "compras-ingresadas", name: "Compras ingresadas", category: "Ventas e inventarios", icon: PackageCheck, available: true, permission: "compras-ingresadas" },
  // The sale, its cost and the gross margin, by period and breakdown (2026-12-07); read only.
  { key: "ventas-margenes", name: "Ventas y márgenes", category: "Ventas e inventarios", icon: BadgePercent, available: true, permission: "ventas-margenes" },
  // Stock, capital, payables, sales, ODC and purchases on one page (2026-12-24); read only, on by
  // default in BI and Abastecimiento. Listed under «Resumen del área», not in its group.
  { key: "resumen-360", name: "Resumen 360", category: "Ventas e inventarios", icon: LayoutDashboard, available: true, permission: "resumen-360", pinned: true },
  {
    key: "monitoreo",
    segment: BOARD_SEGMENT,
    name: "Tablero general",
    category: "Monitoreo",
    icon: Activity,
    available: true,
    permission: "monitoreo",
  },
  {
    key: "aplicativos",
    segment: APPS_SEGMENT,
    name: "Aplicativos",
    category: "Monitoreo",
    icon: AppWindow,
    available: true,
    permission: "monitoreo",
  },
  {
    key: "datawarehouse",
    segment: DWH_SEGMENT,
    name: "Datawarehouse",
    category: "Monitoreo",
    icon: Database,
    available: true,
    permission: "datawarehouse",
    subItems: (base, slug) => [
      { id: `${slug}-datawarehouse-secuencias`, name: "Secuencias", path: `${base}/secuencias`, icon: Workflow },
      { id: `${slug}-datawarehouse-frescura`, name: "Frescura", path: `${base}/frescura`, icon: Hourglass },
      { id: `${slug}-datawarehouse-horario`, name: "Horario del día", path: `${base}/horario`, icon: CalendarClock },
      { id: `${slug}-datawarehouse-extracciones`, name: "Extracciones", path: `${base}/extracciones`, icon: ListChecks },
    ],
  },
  { key: "apoyos", name: "Maestro de apoyos", category: "Apoyos proveedores", icon: HandCoins, available: true, permission: "apoyos" },
  {
    // Locked to BI in the API's catalog: what each supplier owes for the month's supported sales.
    key: SUPPORT_SETTLEMENTS_SEGMENT,
    name: "Liquidación de apoyos",
    category: "Apoyos proveedores",
    icon: BadgeDollarSign,
    available: true,
    permission: "liquidacion-apoyos",
  },
  {
    key: "maestros",
    segment: MASTERS_SEGMENT,
    name: "Maestros",
    category: "Maestros generales",
    icon: Database,
    available: true,
    permission: "maestros",
    // No landing (decided 2026-11-23): the row only opens its pages, the typed
    // general masters. Every page of the standard is built here; `visibleModules`
    // keeps the ones the area lists. On the collapsed rail the row expands it
    // and opens them.
    hasPage: false,
    subItems: (base, slug) =>
      COMMERCIAL_MASTERS.map((master) => ({
        id: `${slug}-maestros-${master.key}`,
        name: master.name,
        path: `${base}/${master.key}`,
        icon: master.icon,
        generalMaster: master.key,
      })),
  },
  {
    // Customers and products rebuilt in the DWH on demand (2026-12-07); on by default in BI. The
    // API's bell notice links to /{area}/actualizacion-maestros, so the key is the segment.
    key: "actualizacion-maestros",
    name: "Actualización de maestros",
    category: "Maestros generales",
    icon: RefreshCcw,
    available: true,
    permission: "actualizacion-maestros",
  },
  { key: "documentos", name: "Gestor documental", category: "Documentación", icon: FolderOpen, available: true, permission: "documentos" },
  {
    // On in every area, like the document manager whose files its steps point to.
    key: "rutas-formacion",
    segment: TRAINING_SEGMENT,
    name: "Rutas de formación",
    category: "Documentación",
    icon: GraduationCap,
    available: true,
    permission: "rutas-formacion",
  },
  {
    // Locked to BI in the API's catalog, read only: the rules the platform calculates with, written
    // in docs/reglas/ of the API and served as Markdown (API #197).
    key: BUSINESS_RULES_SEGMENT,
    name: "Reglas de negocio",
    category: "Documentación",
    icon: BookOpen,
    available: true,
    permission: "reglas-negocio",
  },
  {
    // On in TI by default, not locked: whoever is in charge of training manages every area's routes from here.
    key: TRAINING_ADMIN_SEGMENT,
    name: "Gestión de formación",
    category: "Administración",
    icon: School,
    available: true,
    permission: "gestion-formacion",
  },
];

function buildModule({ key, segment, subItems, ...template }: ModuleTemplate, areaSlug: string): ModuleItem {
  const id = `${areaSlug}-${key}`;
  const path = `/${areaSlug}/${segment ?? key}`;
  const pages = subItems?.(path, areaSlug) ?? [];
  return {
    ...template,
    id,
    path,
    areaSlug,
    ...(pages.length > 0 ? { subItems: pages } : {}),
  };
}

/**
 * Every row an area can show: its own rows and every API module, whether or
 * not the area has it on. `visibleModules` narrows it to what the person sees;
 * the gates use the full list to know which module a route belongs to.
 */
export function getModulesByArea(areaSlug: string): ModuleItem[] {
  return [
    ...AREA_ROWS.filter((module) => module.areaSlug === areaSlug),
    ...MODULE_TEMPLATES.map((template) => buildModule(template, areaSlug)),
  ];
}

export function findModuleByPath(path: string): ModuleItem | undefined {
  const [, areaSlug] = path.split("/");
  if (!areaSlug) return undefined;
  return getModulesByArea(areaSlug).find((module) => module.path === path);
}
