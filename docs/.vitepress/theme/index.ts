import type { Theme } from "vitepress";
import { defineClientComponent, useData } from "vitepress";
import type { BannerConfig } from "vitepress-plugin-banner";
import { banner } from "vitepress-plugin-banner";
import DefaultTheme from "vitepress/theme";
import { computed, defineComponent, h, provide, ref } from "vue";

import { defaultRule, playgroundKey } from "./playground";

import "./style.css";

export default {
  extends: DefaultTheme,
  Layout: defineComponent({
    setup() {
      const { frontmatter } = useData();
      const config = ref<BannerConfig | false>({ rules: [defaultRule()] });
      provide(playgroundKey, { config });
      const preview = computed(() => frontmatter.value.playground === true);
      return () =>
        h(banner.Layout, {
          config: preview.value ? config.value : undefined,
        });
    },
  }),
  enhanceApp({ app }) {
    app.component(
      "BannerPlayground",
      defineClientComponent(() => import("./banner-playground.vue")),
    );
  },
} satisfies Theme;
