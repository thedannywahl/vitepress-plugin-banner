import { icons as lucide } from "@iconify-json/lucide";

export function resolveFeatureIcons(features: unknown): void {
  if (!Array.isArray(features)) return;
  for (const entry of features) {
    const feature: unknown = entry;
    if (
      typeof feature !== "object" ||
      feature === null ||
      !("icon" in feature) ||
      typeof feature.icon !== "string" ||
      !feature.icon.startsWith("lucide:")
    ) {
      continue;
    }
    const name = feature.icon.slice("lucide:".length);
    const icon = Object.hasOwn(lucide.icons, name) ? lucide.icons[name] : undefined;
    if (!icon) throw new Error(`Unknown Lucide feature icon: ${name}`);
    const width = icon.width ?? lucide.width ?? 24;
    const height = icon.height ?? lucide.height ?? 24;
    feature.icon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">${icon.body}</svg>`;
  }
}
