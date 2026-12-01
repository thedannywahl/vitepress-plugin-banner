import { defineAsyncComponent } from "vue";

/** Register the Vite integration; use banner.Layout in the default theme. */
export const banner = Object.assign(
  function banner() {
    return {
      name: "vitepress-plugin-banner",
      config() {
        return { ssr: { noExternal: ["vitepress-plugin-banner"] } };
      },
    };
  },
  {
    Layout: defineAsyncComponent(async () => {
      const { BannerLayout } = await import("./components.ts");
      return BannerLayout;
    }),
  },
);

export type {
  BannerConfig,
  BannerContext,
  BannerLink,
  BannerPosition,
  BannerRule,
  BannerThemeConfig,
  ResolveBannerRule,
  ResolvedBanner,
} from "./types.ts";
