import { useData } from "vitepress";
import { banner } from "vitepress-plugin-banner";
import type { ResolvedBanner } from "vitepress-plugin-banner";
import DefaultTheme from "vitepress/theme";
import { defineComponent, h } from "vue";

const theme = {
  extends: DefaultTheme,
  Layout: defineComponent({
    setup() {
      const { frontmatter } = useData();
      return () =>
        h(
          banner.Layout,
          null,
          frontmatter.value.configuredIcon === true
            ? undefined
            : {
                icon: ({ banner: notice }: { banner: ResolvedBanner }) =>
                  h(
                    "svg",
                    { viewBox: "0 0 16 16", "aria-hidden": "true", "data-icon-for": notice.id },
                    h("circle", { cx: 8, cy: 8, r: 6, fill: "currentColor" }),
                  ),
              },
        );
    },
  }),
};

export default theme;
