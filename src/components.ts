import { dataSymbol, useData, useRoute } from "vitepress";
import DefaultTheme, { VPIcon, VPImage, VPLink } from "vitepress/theme";
import {
  Teleport,
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  watch,
} from "vue";
import type { PropType, Slot } from "vue";

import { isIconName, normalizePath, resolveBanner } from "./resolve.ts";
import type {
  BannerConfig,
  BannerContext,
  BannerThemeConfig,
  ResolveBannerRule,
  ResolvedBanner,
} from "./types.ts";

import "./style.css";

function renderIcon(banner: ResolvedBanner, slot: Slot | undefined) {
  if (slot) return slot({ banner });
  const { icon } = banner;
  if (typeof icon === "string" && isIconName(icon)) {
    return [h(VPIcon, { icon, "aria-hidden": "true" })];
  }
  return icon !== null && icon !== undefined && icon !== false && icon !== ""
    ? [h(VPImage, { image: icon })]
    : undefined;
}

/** Present a resolved banner. BannerLayout supplies configuration and placement automatically. */
export const Banner = defineComponent({
  name: "VPBanner",
  props: {
    banner: { type: Object as PropType<ResolvedBanner>, required: true },
  },
  setup(props, { slots }) {
    const element = ref<HTMLElement>();
    const target = ref<HTMLElement>();
    let dispose: (() => void) | undefined;
    let mounted = false;
    let generation = 0;

    async function place() {
      const current = ++generation;
      target.value = undefined;
      await nextTick();
      dispose?.();
      dispose = undefined;
      if (!mounted || current !== generation) return;
      const root = element.value;
      const layout = root?.closest<HTMLElement>(".Layout");
      if (!root || !layout) return;
      const { position } = props.banner;
      let host: HTMLElement | undefined;
      if (position === "nav-top" || position === "nav-bottom") {
        const nav = layout.querySelector(".VPNavBar");
        if (!nav) return;
        host = document.createElement("div");
        host.className = "VPBannerHost";
        if (position === "nav-top") nav.before(host);
        else nav.after(host);
      } else if (position === "content-bottom" && layout.querySelector(".VPHome")) {
        // The default theme has no slot after home Markdown content.
        host = document.createElement("div");
        host.className = "VPBannerHost";
        layout.querySelector("#VPContent")?.append(host);
      }
      target.value = host;
      const oldHeight = layout.style.getPropertyValue("--vp-banner-height");
      const oldPosition = layout.getAttribute("data-vp-banner-position");
      const oldTop = layout.style.getPropertyValue("--vp-layout-top-height");
      const oldNav = layout.style.getPropertyValue("--vp-nav-height");
      const baseTop =
        getComputedStyle(layout).getPropertyValue("--vp-layout-top-height").trim() || "0px";
      const baseNav = getComputedStyle(layout).getPropertyValue("--vp-nav-height").trim() || "64px";
      const oldBaseNav = layout.style.getPropertyValue("--vp-banner-nav-height");
      layout.style.setProperty("--vp-banner-nav-height", baseNav);
      layout.setAttribute("data-vp-banner-position", position);
      function measure() {
        if (!element.value) return;
        const height = `${element.value.getBoundingClientRect().height}px`;
        layout!.style.setProperty("--vp-banner-height", height);
        if (position === "page-top") {
          layout!.style.setProperty("--vp-layout-top-height", `calc(${baseTop} + ${height})`);
        }
        if (position === "nav-top" || position === "nav-bottom") {
          layout!.style.setProperty("--vp-nav-height", `calc(${baseNav} + ${height})`);
        }
      }
      const observer = new ResizeObserver(measure);
      dispose = () => {
        observer.disconnect();
        host?.remove();
        if (oldPosition === null) layout.removeAttribute("data-vp-banner-position");
        else layout.setAttribute("data-vp-banner-position", oldPosition);
        for (const [property, value] of [
          ["--vp-banner-height", oldHeight],
          ["--vp-layout-top-height", oldTop],
          ["--vp-nav-height", oldNav],
        ]) {
          if (value) layout.style.setProperty(property, value);
          else layout.style.removeProperty(property);
        }
        if (oldBaseNav) layout.style.setProperty("--vp-banner-nav-height", oldBaseNav);
        else layout.style.removeProperty("--vp-banner-nav-height");
      };
      await nextTick();
      if (mounted && current === generation && element.value) {
        observer.observe(element.value, { box: "border-box" });
        measure();
      }
    }

    onMounted(() => {
      mounted = true;
      void place();
    });
    watch(
      () => props.banner.position,
      () => {
        if (mounted) void place();
      },
      { flush: "post" },
    );
    onBeforeUnmount(() => {
      mounted = false;
      generation++;
      dispose?.();
    });

    return () => {
      const { banner } = props;
      const icon = renderIcon(banner, slots.icon);
      const color =
        banner.color === "information"
          ? "note"
          : banner.color === "vendor"
            ? "important"
            : banner.color;
      const text = [
        banner.label ? h("strong", { class: "label" }, `${banner.label}: `) : undefined,
        h("span", { class: "message" }, banner.message),
      ];
      const content = h(
        "div",
        {
          class: ["content", color, banner.variant, banner.position],
          role: banner.role === "status" ? "status" : undefined,
          "data-banner-id": banner.id,
        },
        [
          icon ? h("span", { class: "icon" }, icon) : undefined,
          banner.role === "alert" ? h("span", { role: "alert" }, text) : text,
          banner.link
            ? h(
                VPLink,
                { class: "link", href: banner.link.href, target: banner.link.target },
                () => banner.link!.text,
              )
            : undefined,
        ],
      );
      const wrapper = h("div", { ref: element, class: "VPBanner" }, content);
      return target.value ? h(Teleport, { to: target.value }, wrapper) : wrapper;
    };
  },
});

/** Default-theme layout with locale-aware banners and an optional consumer-side rule resolver. */
export const BannerLayout = defineComponent({
  name: "VPBannerLayout",
  props: {
    // Vue's runtime constructors need PropType assertions to express their TypeScript values.
    /* oxlint-disable typescript/no-unsafe-type-assertion */
    config: { type: [Object, Boolean] as PropType<BannerConfig | false>, default: undefined },
    resolveRule: { type: Function as PropType<ResolveBannerRule>, default: undefined },
    /* oxlint-enable typescript/no-unsafe-type-assertion */
    layout: { type: [String, Boolean], default: undefined },
  },
  setup(props, { slots, attrs }) {
    const data = useData<BannerThemeConfig>();
    const route = useRoute();
    provide(dataSymbol, {
      ...data,
      frontmatter: computed(() =>
        props.layout === undefined
          ? data.frontmatter.value
          : {
              ...data.frontmatter.value,
              layout: props.layout,
            },
      ),
    });
    const banner = computed(() => {
      const { config = data.theme.value.banner } = props;
      const context: BannerContext = {
        page: data.page.value,
        theme: data.theme.value,
        site: data.site.value,
        locale: data.localeIndex.value,
        path: normalizePath(route.path, data.site.value.base),
        layout: props.layout ?? data.frontmatter.value.layout ?? "doc",
      };
      return resolveBanner(config, context, props.resolveRule);
    });
    return () => {
      const selected = banner.value;
      if (!selected) return h(DefaultTheme.Layout, attrs, slots);
      const layout: unknown = props.layout ?? data.frontmatter.value.layout ?? "doc";
      const top = selected.position === "content-top";
      const bottom = selected.position === "content-bottom";
      const slot =
        top || bottom
          ? layout === "home"
            ? top
              ? "home-hero-before"
              : "home-features-after"
            : layout === "page"
              ? top
                ? "page-top"
                : "page-bottom"
              : top
                ? "doc-before"
                : "doc-after"
          : selected.position === "page-bottom"
            ? "layout-bottom"
            : "layout-top";
      const renderBanner = () =>
        h(
          Banner,
          { banner: selected, key: selected.id },
          slots.icon ? { icon: slots.icon } : undefined,
        );
      return h(DefaultTheme.Layout, attrs, {
        ...slots,
        [slot]: () => [
          top ? renderBanner() : slots[slot]?.(),
          top ? slots[slot]?.() : renderBanner(),
        ],
      });
    };
  },
});
