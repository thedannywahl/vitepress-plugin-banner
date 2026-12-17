import type {
  BannerConfig,
  BannerContext,
  BannerRule,
  ResolveBannerRule,
  ResolvedBanner,
} from "./types.ts";

const positions = new Set([
  "page-top",
  "page-bottom",
  "nav-top",
  "nav-bottom",
  "content-top",
  "content-bottom",
]);
const colors = new Set([
  "default",
  "brand",
  "tip",
  "note",
  "success",
  "important",
  "warning",
  "danger",
  "caution",
  "information",
  "vendor",
]);
const iconNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function fail(message: string): never {
  throw new TypeError(`[vitepress-plugin-banner] ${message}`);
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateUrl(value: unknown, field: string, image = false): void {
  if (typeof value !== "string" || (image && !value.trim())) {
    fail(`${field} must be a nonempty image path or URL.`);
  }
  if (
    value.startsWith("//") ||
    value.includes("\\") ||
    value.split("").some((char) => char.codePointAt(0)! <= 32 || char.codePointAt(0) === 127)
  ) {
    fail(`${field} must not contain whitespace, controls, backslashes, or protocol-relative URLs.`);
  }
  const { protocol } = new URL(value, "https://banner.invalid");
  if (!(image ? ["https:", "http:"] : ["https:", "http:", "mailto:"]).includes(protocol)) {
    fail(`Unsupported ${field} protocol.`);
  }
}

/** Identify VitePress collection:name icon references. */
export function isIconName(value: string): boolean {
  return iconNamePattern.test(value);
}

function validateIcon(icon: unknown): void {
  if (icon === undefined || icon === false) return;
  if (typeof icon === "string") {
    if (!isIconName(icon)) validateUrl(icon, "icon", true);
    return;
  }
  if (!object(icon)) {
    fail("icon must be an icon name, image path, { src }, { light, dark }, or false.");
  }
  if (icon.alt !== undefined && typeof icon.alt !== "string") fail("icon.alt must be a string.");
  if ("src" in icon) {
    validateUrl(icon.src, "icon.src", true);
  } else {
    validateUrl(icon.light, "icon.light", true);
    validateUrl(icon.dark, "icon.dark", true);
  }
}

function validateRole(role: unknown): void {
  if (role !== undefined && role !== false && role !== "status" && role !== "alert") {
    fail("role must be status, alert, or false.");
  }
}

function validateLink(link: unknown): void {
  if (link === undefined) return;
  if (!object(link) || typeof link.text !== "string" || typeof link.href !== "string") {
    fail("link requires string text and href.");
  }
  if (link.target !== undefined && typeof link.target !== "string") {
    fail("link.target must be a string.");
  }
  validateUrl(link.href, "link.href");
}

function validateDismissal(rule: Record<string, unknown>): void {
  if (rule.dismissible !== undefined && typeof rule.dismissible !== "boolean") {
    fail("dismissible must be boolean.");
  }
  if (
    rule.dismissalStorage !== undefined &&
    rule.dismissalStorage !== "local" &&
    rule.dismissalStorage !== "session"
  ) {
    fail("dismissalStorage must be local or session.");
  }
  if (
    rule.dismissLabel !== undefined &&
    (typeof rule.dismissLabel !== "string" || !rule.dismissLabel.trim())
  ) {
    fail("dismissLabel must be a nonempty string.");
  }
}

function resolveDismissal(rule: BannerRule) {
  return {
    dismissible: rule.dismissible ?? false,
    dismissalStorage: rule.dismissalStorage ?? "local",
    dismissLabel: rule.dismissLabel ?? "Dismiss announcement",
  };
}

/** Normalize URL paths, including index and .html spellings, without stripping locale prefixes. */
export function normalizePath(path: string, base = "/"): string {
  let result = decodeURI(path.split("#")[0].split("?")[0]);
  if (!result.startsWith("/")) result = `/${result}`;
  if (base !== "/" && result.startsWith(base)) result = `/${result.slice(base.length)}`;
  if (result.endsWith(".md")) result = result.slice(0, -3);
  if (result.endsWith(".html")) result = result.slice(0, -5);
  if (result.endsWith("/index")) result = result.slice(0, -5);
  while (result.length > 1 && result.endsWith("/")) result = result.slice(0, -1);
  return result;
}

function validate(rule: unknown, partial = false): asserts rule is BannerRule {
  if (!object(rule)) fail("A banner rule must be an object.");
  if (!partial && (typeof rule.id !== "string" || !rule.id.trim())) fail("Each rule needs an id.");
  if ((!partial || rule.message !== undefined) && typeof rule.message !== "string") {
    fail("A banner needs a string message.");
  }
  if (rule.label !== undefined && typeof rule.label !== "string") fail("label must be a string.");
  if (rule.enabled !== undefined && typeof rule.enabled !== "boolean") {
    fail("enabled must be boolean.");
  }
  validateDismissal(rule);
  if (
    rule.position !== undefined &&
    (typeof rule.position !== "string" || !positions.has(rule.position))
  ) {
    fail("Unknown position.");
  }
  if (rule.color !== undefined && (typeof rule.color !== "string" || !colors.has(rule.color))) {
    fail("Unknown color.");
  }
  if (rule.variant !== undefined && rule.variant !== "soft" && rule.variant !== "solid") {
    fail("variant must be soft or solid.");
  }
  validateRole(rule.role);
  validateIcon(rule.icon);
  validateLink(rule.link);
  if (rule.when !== undefined) {
    if (!object(rule.when)) fail("when must be an object.");
    for (const [key, values] of Object.entries(rule.when)) {
      if (
        !["layouts", "paths", "prefixes", "excludePaths", "excludePrefixes"].includes(key) ||
        !Array.isArray(values) ||
        !values.every((value) => typeof value === "string")
      ) {
        fail(`Invalid when.${key} filter.`);
      }
      if (key === "layouts" && !values.every((value) => ["home", "doc", "page"].includes(value))) {
        fail("when.layouts supports home, doc, and page.");
      }
    }
  }
}

function matches(rule: BannerRule, context: BannerContext): boolean {
  if (rule.enabled === false) return false;
  const { when } = rule;
  if (!when) return true;
  const { path } = context;
  const exact = (paths: string[]) => paths.some((item) => normalizePath(item) === path);
  const prefix = (paths: string[]) =>
    paths.some((item) => {
      const start = normalizePath(item);
      return start === "/" || path === start || path.startsWith(`${start}/`);
    });
  return (
    (!when.layouts || when.layouts.some((layout) => layout === context.layout)) &&
    ((!when.paths && !when.prefixes) ||
      Boolean(when.paths && exact(when.paths)) ||
      Boolean(when.prefixes && prefix(when.prefixes))) &&
    !(when.excludePaths && exact(when.excludePaths)) &&
    !(when.excludePrefixes && prefix(when.excludePrefixes))
  );
}

/** Resolve the first matching rule, then apply the page override. */
export function resolveBanner(
  config: BannerConfig | false | undefined,
  context: BannerContext,
  resolver?: ResolveBannerRule,
): ResolvedBanner | undefined {
  if (context.page.isNotFound || !["home", "doc", "page"].includes(String(context.layout))) {
    return undefined;
  }
  const override: unknown = context.page.frontmatter.banner;
  if (override === false) return undefined;
  if (override !== undefined) validate(override, true);
  let selected: BannerRule | undefined;
  if (config !== undefined && config !== false) {
    if (!object(config) || !Array.isArray(config.rules)) fail("banner requires a rules array.");
    if (config.position !== undefined && !positions.has(config.position)) {
      fail("Unknown global position.");
    }
    validateRole(config.role);
    const ids = new Set<string>();
    for (const rule of config.rules) {
      validate(rule);
      if (ids.has(rule.id)) fail(`Duplicate rule id: ${rule.id}`);
      ids.add(rule.id);
    }
    for (const rule of config.rules) {
      if (rule.enabled === false) continue;
      const candidate = resolver ? resolver(rule, context) : rule;
      if (candidate === false) continue;
      validate(candidate);
      if (matches(candidate, context)) {
        selected = candidate;
        break;
      }
    }
  }
  if (!selected && override === undefined) return undefined;
  const result = { id: "page", ...selected, ...(object(override) ? override : {}) };
  validate(result);
  if (result.enabled === false) return undefined;
  const position =
    result.position ?? (config === false ? undefined : config?.position) ?? "nav-bottom";
  if (context.page.frontmatter.navbar === false && ["nav-top", "nav-bottom"].includes(position)) {
    return undefined;
  }
  return {
    ...result,
    ...resolveDismissal(result),
    position,
    color: result.color ?? "default",
    variant: result.variant ?? "soft",
    role: result.role ?? (config === false ? undefined : config?.role) ?? "status",
  };
}
