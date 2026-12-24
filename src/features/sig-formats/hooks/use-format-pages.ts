"use client";

import type { ModuleItem } from "@/shared/config/areas.config";

import { formatIcon, groupFormats } from "../lib/format";
import { useFormats } from "./use-sig-formats";

/**
 * The area's modules with its formats (GET /formats?area=) as Formatos' pages, under their
 * category («Inspecciones», «Residuos»). Asked only while the area shows the module; until the
 * answer arrives, or if it fails, the row is a plain link to the module's own page, which lists
 * the formats too.
 */
export function useFormatPages(modules: ModuleItem[]): ModuleItem[] {
  const host = modules.find((module) => module.dynamicPages === "sig-formats");
  const { data: formats } = useFormats(host?.areaSlug ?? null);
  if (!host || !formats || formats.length === 0) return modules;

  return modules.map((module) =>
    module === host
      ? {
          ...module,
          // Grouped first: the tray writes a heading where the category changes.
          subItems: groupFormats(formats).flatMap((category) =>
            category.formats.map((format) => ({
              id: `${module.id}-${format.slug}`,
              name: format.short_name,
              path: `${module.path}/${format.slug}`,
              icon: formatIcon(format.icon),
              group: category.label,
            }))
          ),
        }
      : module
  );
}
