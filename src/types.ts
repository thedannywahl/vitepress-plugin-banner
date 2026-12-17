import type { DefaultTheme, PageData, SiteData } from "vitepress";

/** Placement of a banner in the default theme. */
export type BannerPosition =
  | "page-top"
  | "page-bottom"
  | "nav-top"
  | "nav-bottom"
  | "content-top"
  | "content-bottom";

/** Text and destination for a banner link. */
export interface BannerLink {
  text: string;
  href: string;
  target?: string;
}

/** An announcement and the pages where it can appear. */
export interface BannerRule {
  id: string;
  enabled?: boolean;
  dismissible?: boolean;
  dismissalStorage?: "local" | "session";
  dismissLabel?: string;
  label?: string;
  message: string;
  /** VitePress icon name, themeable image path, or false to disable the icon. */
  icon?: DefaultTheme.ThemeableImage | false;
  link?: BannerLink;
  role?: "status" | "alert" | false;
  color?:
    | "default"
    | "brand"
    | "tip"
    | "note"
    | "success"
    | "important"
    | "warning"
    | "danger"
    | "caution"
    | "information"
    | "vendor";
  variant?: "soft" | "solid";
  position?: BannerPosition;
  when?: {
    layouts?: ("home" | "doc" | "page")[];
    paths?: string[];
    prefixes?: string[];
    excludePaths?: string[];
    excludePrefixes?: string[];
  };
}

/** Default placement, announcement role, and ordered rules. */
export interface BannerConfig {
  position?: BannerPosition;
  role?: BannerRule["role"];
  rules: BannerRule[];
}

/** VitePress default-theme configuration with optional banners. */
export interface BannerThemeConfig extends DefaultTheme.Config {
  banner?: BannerConfig | false;
}

/** Page and locale information supplied to a rule resolver. */
export interface BannerContext {
  page: PageData;
  theme: BannerThemeConfig;
  site: SiteData;
  locale: string;
  /** Site-relative URL without the deployment base; locale/version prefixes are retained. */
  path: string;
  /** Consumers can map their custom layouts to a standard layout. */
  layout: unknown;
}

/** Adjust or reject a rule before matching it against the current page. */
export type ResolveBannerRule = (
  rule: Readonly<BannerRule>,
  context: Readonly<BannerContext>,
) => BannerRule | false;

/** A selected rule with its rendering defaults applied. */
export interface ResolvedBanner extends BannerRule {
  color: NonNullable<BannerRule["color"]>;
  variant: "soft" | "solid";
  position: BannerPosition;
  role: NonNullable<BannerRule["role"]>;
}
