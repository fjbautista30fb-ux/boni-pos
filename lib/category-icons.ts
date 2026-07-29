import type { LucideIcon } from "lucide-react";
import { icons, Package } from "lucide-react";

export const DEFAULT_CATEGORY_ICON = "Package";

/** PascalCase Lucide names without the `Icon` suffix (e.g. `Package`). */
export const LUCIDE_ICON_NAMES = Object.keys(icons).sort((a, b) =>
  a.localeCompare(b),
);

export function getCategoryIcon(icon: string | null | undefined): LucideIcon {
  if (icon && icon in icons) {
    return icons[icon as keyof typeof icons] as LucideIcon;
  }

  const withSuffix = icon ? `${icon}Icon` : "";
  if (withSuffix && withSuffix in icons) {
    return icons[withSuffix as keyof typeof icons] as LucideIcon;
  }

  return Package as LucideIcon;
}

export function isLucideIconName(icon: string): boolean {
  return icon in icons || `${icon}Icon` in icons;
}
