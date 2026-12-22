import { defineConfig } from "vitepress";
import type { BannerThemeConfig } from "vitepress-plugin-banner";
import { banner } from "vitepress-plugin-banner";

import { resolveFeatureIcons } from "./plugins/feature-icons";
import { expandTheme, pruneThemeBundle } from "./plugins/pantoken-theme";

const description = "Accessible, localized announcement banners for the VitePress 2 default theme.";
const socialImage = "https://iywahl.com/vitepress-plugin-banner/social/banner.png";
const socialImageAlt = "VitePress Banner. Announcements that fit your docs.";
const base = "/vitepress-plugin-banner/";

export default defineConfig<BannerThemeConfig>({
  title: "VitePress Banner",
  description,
  base,
  cleanUrls: true,
  lang: "en",
  transformPageData({ frontmatter }) {
    resolveFeatureIcons(frontmatter.features);
  },
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: `${base}icons/favicon.svg` }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "VitePress Banner" }],
    ["meta", { property: "og:image", content: socialImage }],
    ["meta", { property: "og:image:type", content: "image/png" }],
    ["meta", { property: "og:image:width", content: "1200" }],
    ["meta", { property: "og:image:height", content: "630" }],
    ["meta", { property: "og:image:alt", content: socialImageAlt }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
    ["meta", { name: "twitter:image", content: socialImage }],
    ["meta", { name: "twitter:image:alt", content: socialImageAlt }],
  ],
  transformHead({ title, description: pageDescription }) {
    return [
      ["meta", { property: "og:title", content: title }],
      ["meta", { property: "og:description", content: pageDescription }],
      ["meta", { name: "twitter:title", content: title }],
      ["meta", { name: "twitter:description", content: pageDescription }],
    ];
  },
  vite: {
    css: { postcss: { plugins: [expandTheme()] } },
    build: { cssCodeSplit: false },
    plugins: [banner(), pruneThemeBundle()],
  },
  themeConfig: {
    logo: {
      light: "/icons/banner-light.svg",
      dark: "/icons/banner-dark.svg",
      alt: "",
    },
    search: { provider: "local" },
    nav: [
      { text: "Guide", link: "/guide/" },
      { text: "Reference", link: "/reference" },
      { text: "Playground", link: "/playground" },
    ],
    sidebar: [
      {
        text: "Guide",
        items: [
          { text: "What is VitePress Banner?", link: "/guide/" },
          { text: "Getting started", link: "/guide/getting-started" },
          { text: "Rules", link: "/guide/rules" },
          { text: "Page overrides", link: "/guide/page-overrides" },
          { text: "Localization", link: "/guide/localization" },
          { text: "Appearance", link: "/guide/appearance" },
          { text: "Accessibility", link: "/guide/accessibility" },
        ],
      },
      {
        text: "Explore",
        items: [
          { text: "Configuration reference", link: "/reference" },
          { text: "Playground", link: "/playground" },
          { text: "Changelog", link: "/changelog" },
        ],
      },
    ],
    socialLinks: [
      { icon: "github", link: "https://github.com/thedannywahl/vitepress-plugin-banner" },
    ],
    footer: { message: "Released under the MIT License." },
    banner: {
      rules: [
        {
          id: "docs-playground",
          message: "Make this banner your own.",
          icon: "lucide:megaphone",
          color: "brand",
          dismissible: true,
          dismissalStorage: "local",
          link: { text: "Open the playground", href: "/playground" },
          role: false,
        },
      ],
    },
  },
});
