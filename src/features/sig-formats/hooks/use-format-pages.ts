"use client";

import type { ModuleItem } from "@/shared/config/areas.config";

import { formatIcon } from "../lib/format";
import { useFormats } from "./use-sig-formats";

/**
 * The area's modules with the formats of GET /formats as Formatos' pages, under their category
 * («Inspecciones»). Asked only while the area shows the module; until the answer arrives, or if
 * it fails, the row is a plain link to the module's own page, which lists the formats too.
 */
export function useFormatPages(modules: ModuleItem[]): ModuleItem[] {
  const host = modules.find((module) => module.dynamicPages === "sig-formats");
  const { data: formats } = useFormats(host !== undefined);
  if (!host || !formats || formats.length === 0) return modules;

  return modules.map((module) =>
    module === host
      ? {
          ...module,
          subItems: formats.map((format) => ({
            id: `${module.id}-${format.slug}`,
            name: format.short_name,
            path: `${module.path}/${format.slug}`,
            icon: formatIcon(format.icon),
            group: format.category_label,
          })),
        }
      : module
  );
}
