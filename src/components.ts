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

function renderBannerContent(
  banner: ResolvedBanner,
  iconSlot: Slot | undefined,
  dismiss: () => void,
) {
  const icon = renderIcon(banner, iconSlot);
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
  const dismissButton = banner.dismissible
    ? h(
        "button",
        {
          class: "dismiss",
          type: "button",
          "aria-label": banner.dismissLabel ?? "Dismiss announcement",
          onClick: dismiss,
        },
        [
          h(
            "svg",
            {
              "aria-hidden": "true",
              viewBox: "0 0 24 24",
              fill: "none",
              stroke: "currentColor",
              "stroke-width": "2",
            },
            h("path", { d: "M6 6l12 12M18 6L6 18" }),
          ),
        ],
      )
    : undefined;

  return h(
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
      dismissButton,
    ],
  );
}

function getDismissalStorage(storage: NonNullable<ResolvedBanner["dismissalStorage"]>): Storage {
  return storage === "session" ? globalThis.sessionStorage : globalThis.localStorage;
}

function getDismissalKey(id: string): string {
  return `vitepress-plugin-banner:dismissed:${encodeURIComponent(id)}`;
}

function warnDismissalFailure(
  action: "read" | "write",
  banner: ResolvedBanner,
  error: unknown,
): void {
  const storage = banner.dismissalStorage ?? "local";
  console.warn(
    `[vitepress-plugin-banner] Could not ${action} dismissal for banner "${banner.id}" using ${storage}Storage.`,
    error,
  );
}

function createHost(
  layout: HTMLElement,
  position: ResolvedBanner["position"],
): HTMLElement | null | undefined {
  if (position === "nav-top" || position === "nav-bottom") {
    const nav = layout.querySelector(".VPNavBar");
    if (!nav) return null;
    const host = document.createElement("div");
    host.className = "VPBannerHost";
    if (position === "nav-top") nav.before(host);
    else nav.after(host);
    return host;
  }
  // The default theme has no slot after home Markdown content.
  if (position !== "content-bottom" || !layout.querySelector(".VPHome")) return undefined;
  const host = document.createElement("div");
  host.className = "VPBannerHost";
  layout.querySelector("#VPContent")?.append(host);
  return host;
}

function useBannerPlacement(
  getPosition: () => ResolvedBanner["position"],
  isVisible: () => boolean,
) {
  const element = ref<HTMLElement>();
  const target = ref<HTMLElement>();
  let dispose: (() => void) | undefined;
  let mounted = false;
  let generation = 0;

  function clear() {
    generation++;
    target.value = undefined;
    dispose?.();
    dispose = undefined;
  }

  async function place() {
    const current = ++generation;
    target.value = undefined;
    await nextTick();
    dispose?.();
    dispose = undefined;
    if (!mounted || current !== generation || !isVisible()) return;
    const root = element.value;
    const layout = root?.closest<HTMLElement>(".Layout");
    if (!root || !layout) return;
    const layoutElement = layout;
    const position = getPosition();
    const host = createHost(layoutElement, position);
    if (host === null) return;
    target.value = host;
    const oldHeight = layoutElement.style.getPropertyValue("--vp-banner-height");
    const oldPosition = layoutElement.getAttribute("data-vp-banner-position");
    const oldTop = layoutElement.style.getPropertyValue("--vp-layout-top-height");
    const oldNav = layoutElement.style.getPropertyValue("--vp-nav-height");
    const baseTop =
      getComputedStyle(layoutElement).getPropertyValue("--vp-layout-top-height").trim() || "0px";
    const baseNav =
      getComputedStyle(layoutElement).getPropertyValue("--vp-nav-height").trim() || "64px";
    const oldBaseNav = layoutElement.style.getPropertyValue("--vp-banner-nav-height");
    layoutElement.style.setProperty("--vp-banner-nav-height", baseNav);
    layoutElement.setAttribute("data-vp-banner-position", position);
    function measure() {
      if (!element.value) return;
      const height = `${element.value.getBoundingClientRect().height}px`;
      layoutElement.style.setProperty("--vp-banner-height", height);
      if (position === "page-top") {
        layoutElement.style.setProperty("--vp-layout-top-height", `calc(${baseTop} + ${height})`);
      }
      if (position === "nav-top" || position === "nav-bottom") {
        layoutElement.style.setProperty("--vp-nav-height", `calc(${baseNav} + ${height})`);
      }
    }
    const observer = new ResizeObserver(measure);
    dispose = () => {
      observer.disconnect();
      host?.remove();
      if (oldPosition === null) layoutElement.removeAttribute("data-vp-banner-position");
      else layoutElement.setAttribute("data-vp-banner-position", oldPosition);
      for (const [property, value] of [
        ["--vp-banner-height", oldHeight],
        ["--vp-layout-top-height", oldTop],
        ["--vp-nav-height", oldNav],
      ]) {
        if (value) layoutElement.style.setProperty(property, value);
        else layoutElement.style.removeProperty(property);
      }
      if (oldBaseNav) layoutElement.style.setProperty("--vp-banner-nav-height", oldBaseNav);
      else layoutElement.style.removeProperty("--vp-banner-nav-height");
    };
    await nextTick();
    if (mounted && current === generation && element.value) {
      observer.observe(element.value, { box: "border-box" });
      measure();
    }
  }

  async function start() {
    mounted = true;
    await place();
  }

  onBeforeUnmount(() => {
    mounted = false;
    clear();
  });

  return { element, target, start, refresh: place, clear };
}

/** Present a resolved banner. BannerLayout supplies configuration and placement automatically. */
export const Banner = defineComponent({
  name: "VPBanner",
  props: {
    banner: { type: Object as PropType<ResolvedBanner>, required: true },
  },
  setup(props, { slots }) {
    const dismissed = ref(false);
    const dismissalReady = ref(!props.banner.dismissible);
    let clientMounted = false;
    const placement = useBannerPlacement(
      () => props.banner.position,
      () => !dismissed.value,
    );

    function loadDismissal() {
      const { banner } = props;
      dismissed.value = false;
      if (!banner.dismissible) return;
      try {
        const storage = banner.dismissalStorage ?? "local";
        dismissed.value = getDismissalStorage(storage).getItem(getDismissalKey(banner.id)) === "1";
      } catch (error) {
        warnDismissalFailure("read", banner, error);
      }
    }

    function dismiss() {
      const { banner } = props;
      if (!banner.dismissible) return;
      try {
        getDismissalStorage(banner.dismissalStorage ?? "local").setItem(
          getDismissalKey(banner.id),
          "1",
        );
      } catch (error) {
        warnDismissalFailure("write", banner, error);
      }
      dismissed.value = true;
      placement.clear();
    }

    async function initializeDismissal() {
      loadDismissal();
      try {
        await placement.start();
      } finally {
        dismissalReady.value = true;
      }
    }

    async function refreshDismissal() {
      dismissalReady.value = !props.banner.dismissible;
      loadDismissal();
      try {
        await placement.refresh();
      } finally {
        dismissalReady.value = true;
      }
    }

    onMounted(() => {
      clientMounted = true;
      void initializeDismissal();
    });
    watch(
      () =>
        [
          props.banner.position,
          props.banner.id,
          props.banner.dismissible,
          props.banner.dismissalStorage,
        ] as const,
      (current, previous) => {
        if (!clientMounted) return;
        const dismissalChanged =
          current[1] !== previous[1] || current[2] !== previous[2] || current[3] !== previous[3];
        if (dismissalChanged) {
          void refreshDismissal();
        } else if (current[0] !== previous[0]) {
          void placement.refresh();
        }
      },
      { flush: "post" },
    );
    return () => {
      const { banner } = props;
      const wrapper = h(
        "div",
        {
          ref: placement.element,
          class: "VPBanner",
          "data-dismissal-pending": banner.dismissible && !dismissalReady.value ? "" : undefined,
        },
        renderBannerContent(banner, slots.icon, dismiss),
      );
      if (dismissed.value) return null;
      return placement.target.value
        ? h(Teleport, { to: placement.target.value }, wrapper)
        : wrapper;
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
