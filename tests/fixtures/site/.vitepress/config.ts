import { defineConfig } from "vitepress";
import { banner } from "vitepress-plugin-banner";
import type { BannerThemeConfig } from "vitepress-plugin-banner";

export default defineConfig<BannerThemeConfig>({
  base: "/test/",
  cleanUrls: true,
  head: [["link", { rel: "icon", href: "data:," }]],
  vite: { plugins: [banner()] },
  locales: {
    root: { label: "English", lang: "en" },
    fr: {
      label: "French",
      lang: "fr",
      themeConfig: {
        gradedContainers: true,
        banner: {
          rules: [
            {
              id: "translated",
              label: "Information",
              message:
                "Un message traduit suffisamment long pour occuper plusieurs lignes sur un petit appareil et tester la hauteur de la navigation.",
              color: "information",
            },
          ],
        },
      },
    },
  },
  themeConfig: {
    nav: [
      { text: "Home", link: "/" },
      { text: "Guide", link: "/guide" },
      { text: "Page", link: "/page" },
      { text: "End", link: "/bottom" },
      { text: "Empty", link: "/empty" },
      { text: "French", link: "/fr/" },
    ],
    sidebar: [
      { text: "Guide", link: "/guide" },
      {
        text: "Banner positions",
        items: [
          { text: "Page top", link: "/positions/page-top" },
          { text: "Page bottom", link: "/positions/page-bottom" },
          { text: "Nav top", link: "/positions/nav-top" },
          { text: "Nav bottom", link: "/positions/nav-bottom" },
          { text: "Content top", link: "/positions/content-top" },
          { text: "Content bottom", link: "/positions/content-bottom" },
        ],
      },
    ],
    banner: {
      rules: [
        {
          id: "home",
          message: "Home announcement",
          color: "brand",
          position: "page-top",
          when: { layouts: ["home"] },
        },
        {
          id: "notice",
          icon: "/icons/light.svg",
          label: "News",
          message: "Read the documentation.",
          color: "brand",
          link: { text: "Read", href: "/guide" },
          when: { paths: ["/guide"] },
        },
        { id: "fallback", message: "Page announcement." },
      ],
    },
  },
});
