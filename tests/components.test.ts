import { mount } from "@vue/test-utils";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { defineComponent, h, nextTick, ref } from "vue";
import { renderToString } from "vue/server-renderer";

import { Banner, BannerLayout } from "../src/components.ts";
import type { ResolvedBanner } from "../src/types.ts";

const state = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock("vitepress", () => ({
  dataSymbol: Symbol("data"),
  useData: () => state.data,
  useRoute: () => ({ path: "/guide" }),
}));
vi.mock("vitepress/theme", () => ({
  default: {
    Layout: defineComponent({
      setup(_, { slots }) {
        return () =>
          h("div", { class: "Layout" }, [
            slots["layout-top"]?.(),
            h("header", { class: "VPNav" }, h("div", { class: "VPNavBar" })),
            h("main", { id: "VPContent" }, [
              slots["doc-before"]?.(),
              slots["doc-after"]?.(),
              slots["page-top"]?.(),
              slots["page-bottom"]?.(),
              slots["home-hero-before"]?.(),
              slots["home-features-after"]?.(),
            ]),
            slots["layout-bottom"]?.(),
          ]);
      },
    }),
  },
  VPLink: defineComponent({
    props: ["href", "target"],
    setup(props, { slots }) {
      return () => h("a", { href: props.href, target: props.target }, slots.default?.());
    },
  }),
  VPImage: defineComponent({
    name: "VPImage",
    props: ["image"],
    setup() {
      return () => h("img");
    },
  }),
  VPIcon: defineComponent({
    name: "VPIcon",
    props: ["icon"],
    setup() {
      return () => h("span");
    },
  }),
}));

const observers: {
  callback: ResizeObserverCallback;
  disconnect: ReturnType<typeof vi.fn>;
  observer: ResizeObserver;
}[] = [];
vi.stubGlobal(
  "ResizeObserver",
  class implements ResizeObserver {
    public disconnect = vi.fn<() => void>();
    public observe = vi.fn<ResizeObserver["observe"]>();
    public unobserve = vi.fn<ResizeObserver["unobserve"]>();
    public constructor(handler: ResizeObserverCallback) {
      observers.push({ callback: handler, disconnect: this.disconnect, observer: this });
    }
  },
);
const wrappers: ReturnType<typeof mount>[] = [];

afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount();
  observers.length = 0;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
});

const banner: ResolvedBanner = {
  id: "notice",
  label: "News",
  message: "<script>not HTML</script>",
  link: { text: "Read", href: "/guide" },
  color: "brand",
  variant: "soft",
  position: "nav-bottom",
  role: "status",
};
async function settle() {
  await nextTick();
  await nextTick();
  await nextTick();
  await nextTick();
  await nextTick();
  await nextTick();
}
function data() {
  const result = {
    page: ref({
      relativePath: "guide.md",
      frontmatter: {},
      title: "",
      description: "",
      headers: [],
    }),
    frontmatter: ref({}),
    theme: ref({ banner: { rules: [banner] } }),
    site: ref({ base: "/", locales: {} }),
    localeIndex: ref("root"),
  };
  state.data = result;
  return result;
}

test("places below the navbar, measures wrapping, escapes text, and cleans up", async () => {
  document.body.innerHTML =
    '<div class="Layout"><header class="VPNav"><div class="VPNavBar"></div></header><div id="mount"></div></div>';
  const wrapper = mount(Banner, { props: { banner }, attachTo: "#mount" });
  wrappers.push(wrapper);
  await settle();
  const rendered = document.querySelector<HTMLElement>(
    ".VPNavBar + .VPBannerHost .VPBanner > .content",
  )!;

  expect(rendered.parentElement?.className).toBe("VPBanner");
  expect(rendered.classList.contains("nav-bottom")).toBe(true);
  expect(rendered.querySelector(".label")?.tagName).toBe("SPAN");
  expect(rendered.textContent).toContain("<script>not HTML</script>");
  expect(rendered.querySelector("script")).toBeNull();
  expect(rendered.querySelector(".icon")).toBeNull();
  expect(rendered.querySelector("a")?.getAttribute("href")).toBe("/guide");
  expect(document.querySelector(".VPBanner .dismiss")).toBeNull();
  expect(document.querySelector(".VPBanner[data-dismissal-pending]")).toBeNull();

  vi.spyOn(rendered.parentElement!, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ height: 92 }),
  );
  observers[0].callback([], observers[0].observer);

  expect(
    document.querySelector<HTMLElement>(".Layout")!.style.getPropertyValue("--vp-nav-height"),
  ).toContain("92px");

  wrapper.unmount();
  wrappers.pop();

  expect(observers[0].disconnect).toHaveBeenCalledOnce();
  expect(document.querySelector(".VPBannerHost")).toBeNull();
  expect(document.querySelector(".Layout")?.getAttribute("data-vp-banner-position")).toBeNull();
});

test("does not place navbar banners when the navbar host is missing", async () => {
  document.body.innerHTML = '<div class="Layout"><div id="mount"></div></div>';
  const wrapper = mount(Banner, { props: { banner }, attachTo: "#mount" });
  wrappers.push(wrapper);
  await settle();

  expect(document.querySelector(".VPBannerHost")).toBeNull();
  expect(document.querySelector(".Layout")?.getAttribute("data-vp-banner-position")).toBeNull();
});

test("supports accessible persistent dismissal and shares it across locales by banner ID", async () => {
  const current = data();
  current.theme.value.banner.rules = [
    { ...banner, dismissible: true, dismissLabel: "Dismiss release" },
  ];
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();
  const close = document.querySelector<HTMLButtonElement>(".VPBanner > .content > .dismiss")!;

  expect(close.tagName).toBe("BUTTON");
  expect(close.type).toBe("button");
  expect(close.getAttribute("aria-label")).toBe("Dismiss release");
  expect(close.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  expect(document.querySelector(".VPBanner > .content [role='alert'] .dismiss")).toBeNull();
  expect(document.querySelector(".VPBanner[data-dismissal-pending]")).toBeNull();

  close.click();
  await settle();

  expect(document.querySelector(".VPBanner")).toBeNull();
  expect(document.querySelector(".VPBannerHost")).toBeNull();
  expect(document.querySelector(".Layout")?.getAttribute("data-vp-banner-position")).toBeNull();
  expect(globalThis.localStorage.getItem("vitepress-plugin-banner:dismissed:notice")).toBe("1");
  expect(observers[0].disconnect).toHaveBeenCalledOnce();

  wrapper.unmount();
  wrappers.splice(wrappers.indexOf(wrapper), 1);
  current.theme.value.banner.rules = [
    { ...banner, message: "Annonce", dismissible: true, dismissLabel: "Fermer" },
  ];
  current.localeIndex.value = "fr";
  const localized = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(localized);
  await settle();

  expect(document.querySelector(".VPBanner")).toBeNull();

  current.theme.value.banner.rules = [{ ...banner, id: "new-release", dismissible: true }];
  await settle();

  expect(document.querySelector(".VPBanner")).not.toBeNull();
});

test("uses sessionStorage when selected for the banner", async () => {
  const current = data();
  current.theme.value.banner.rules = [
    { ...banner, dismissible: true, dismissalStorage: "session" },
  ];
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();
  document.querySelector<HTMLButtonElement>(".VPBanner > .content > .dismiss")!.click();
  await settle();

  expect(globalThis.sessionStorage.getItem("vitepress-plugin-banner:dismissed:notice")).toBe("1");
  expect(globalThis.localStorage.getItem("vitepress-plugin-banner:dismissed:notice")).toBeNull();
});

test("warns when persistence fails but still dismisses in memory and cleans up", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, dismissible: true }];
  const getItem = vi.fn<Storage["getItem"]>(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  const setItem = vi.fn<Storage["setItem"]>(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  const storage: Storage = {
    length: 0,
    clear: vi.fn<Storage["clear"]>(),
    getItem,
    key: vi.fn<Storage["key"]>(() => null),
    removeItem: vi.fn<Storage["removeItem"]>(),
    setItem,
  };
  const storageGetter = vi.spyOn(globalThis, "localStorage", "get").mockReturnValue(storage);
  const warnings: unknown[][] = [];
  const warning = vi.spyOn(console, "warn").mockImplementation((...args) => {
    warnings.push(args);
  });
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();

  expect(document.querySelector(".VPBanner")).not.toBeNull();
  expect(getItem).toHaveBeenCalledWith("vitepress-plugin-banner:dismissed:notice");
  expect(warning).toHaveBeenCalledWith(
    expect.stringContaining("Could not read dismissal for banner"),
    expect.any(DOMException),
  );

  document.querySelector<HTMLButtonElement>(".VPBanner > .content > .dismiss")!.click();
  await settle();

  expect(setItem).toHaveBeenCalledWith("vitepress-plugin-banner:dismissed:notice", "1");
  expect(warning).toHaveBeenCalledWith(
    expect.stringContaining("Could not write dismissal for banner"),
    expect.any(DOMException),
  );
  expect(document.querySelector(".VPBanner")).toBeNull();
  expect(document.querySelector(".VPBannerHost")).toBeNull();

  storageGetter.mockRestore();
  globalThis.localStorage.setItem("storage-restored", "value");

  expect(globalThis.localStorage.getItem("storage-restored")).toBe("value");
});

test("forwards the optional scoped icon slot before the label and updates it with the banner", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, icon: "/configured.svg" }];
  const wrapper = mount(BannerLayout, {
    attachTo: document.body,
    slots: {
      icon: ({ banner: notice }: { banner: ResolvedBanner }) =>
        h("svg", { "aria-hidden": "true", "data-icon-for": notice.id }),
    },
  });
  wrappers.push(wrapper);
  await settle();
  const icon = document.querySelector(".VPNavBar + .VPBannerHost .VPBanner .icon");

  expect(icon?.querySelector("svg")?.getAttribute("data-icon-for")).toBe("notice");
  expect(icon?.nextElementSibling?.classList.contains("label")).toBe(true);

  current.theme.value.banner.rules = [{ ...banner, id: "translated", position: "content-top" }];
  await settle();

  expect(
    document.querySelector("#VPContent .VPBanner .icon svg")?.getAttribute("data-icon-for"),
  ).toBe("translated");
  expect(document.querySelectorAll(".VPBanner .icon")).toHaveLength(1);
});

test("moves nav-top inside navigation and cleans up when positions change", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, position: "nav-top" }];
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();
  const rendered = document.querySelector<HTMLElement>(
    ".VPNav > .VPBannerHost + .VPNavBar",
  )?.previousElementSibling;

  expect(rendered?.querySelector(".VPBanner > .content.nav-top")).not.toBeNull();

  const element = rendered!.querySelector<HTMLElement>(".VPBanner")!;
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ height: 75 }));
  observers[0].callback([], observers[0].observer);

  expect(
    document.querySelector<HTMLElement>(".Layout")?.style.getPropertyValue("--vp-nav-height"),
  ).toContain("75px");

  current.theme.value.banner.rules = [{ ...banner, position: "page-bottom" }];
  await settle();

  expect(document.querySelector(".VPNav > .VPBannerHost")).toBeNull();
  expect(
    document.querySelector<HTMLElement>(".Layout")?.style.getPropertyValue("--vp-nav-height"),
  ).toBe("");
  expect(observers[0].disconnect).toHaveBeenCalledOnce();
});

test("passes theme-aware images to VPImage and lets frontmatter disable an inherited icon", async () => {
  const current = data();
  const icon = { light: "/light.svg", dark: "/dark.svg", alt: "Release status" };
  current.theme.value.banner.rules = [{ ...banner, icon }];
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();

  expect(wrapper.findComponent({ name: "VPImage" }).props("image")).toEqual(icon);

  current.page.value.frontmatter = { banner: { icon: false } };
  await settle();

  expect(document.querySelector(".VPBanner .icon")).toBeNull();
});

test("renders VitePress icon names and reacts to image overrides", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, icon: "simple-icons:github" }];
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();

  expect(wrapper.findComponent({ name: "VPIcon" }).props("icon")).toBe("simple-icons:github");
  expect(document.querySelector(".VPBanner .icon span")?.getAttribute("aria-hidden")).toBe("true");

  current.page.value.frontmatter = { banner: { icon: "/configured.svg" } };
  await settle();

  expect(wrapper.findComponent({ name: "VPIcon" }).exists()).toBe(false);
  expect(wrapper.findComponent({ name: "VPImage" }).props("image")).toBe("/configured.svg");
});

test("updates announcement roles and keeps the alert text separate from interactive content", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, dismissible: true }];
  const wrapper = mount(BannerLayout, {
    attachTo: document.body,
    slots: { icon: () => h("button", "Icon action") },
  });
  wrappers.push(wrapper);
  await settle();

  expect(document.querySelector(".VPBanner > .content")?.getAttribute("role")).toBe("status");

  current.page.value.frontmatter = { banner: { role: "alert" } };
  await settle();
  const rendered = document.querySelector(".VPBanner > .content")!;
  const alert = rendered.querySelector('[role="alert"]');

  expect(rendered.hasAttribute("role")).toBe(false);
  expect(alert?.textContent).toBe("News: <script>not HTML</script>");
  expect(alert?.querySelector("a, button")).toBeNull();
  expect(rendered.querySelector("a")?.getAttribute("href")).toBe("/guide");
  expect(document.querySelector(".VPBanner > .content > [role='alert'] .dismiss")).toBeNull();
  expect(
    document.querySelector(".VPBanner > .content > .dismiss")?.getAttribute("aria-label"),
  ).toBe("Dismiss announcement");
  expect(rendered.querySelector("button")?.textContent).toBe("Icon action");

  current.page.value.frontmatter = { banner: { role: false } };
  await settle();

  expect(rendered.hasAttribute("role")).toBe(false);
  expect(rendered.querySelector('[role="alert"]')).toBeNull();
});

test("reacts to locale config replacement, frontmatter, and position changes", async () => {
  const current = data();
  const wrapper = mount(BannerLayout, {
    attachTo: document.body,
    slots: { "doc-before": () => h("p", "Existing slot") },
  });
  wrappers.push(wrapper);
  await settle();

  expect(document.querySelectorAll(".VPBanner")).toHaveLength(1);

  current.theme.value.banner.rules = [{ ...banner, message: "Traduit", position: "content-top" }];
  current.localeIndex.value = "fr";
  await settle();

  expect(document.querySelector("#VPContent .VPBanner")?.textContent).toContain("Traduit");
  expect(document.querySelector("#VPContent .VPBanner > .content.content-top")).not.toBeNull();
  expect(document.querySelector("#VPContent")?.textContent).toContain("Existing slot");
  expect(document.querySelector(".VPBannerHost")).toBeNull();

  current.page.value.frontmatter = { banner: false };
  await settle();

  expect(document.querySelector(".VPBanner")).toBeNull();
});

test("passes link targets through and updates them with frontmatter overrides", async () => {
  const current = data();
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();

  expect(document.querySelector(".VPBanner a")?.getAttribute("target")).toBeNull();

  current.page.value.frontmatter = {
    banner: { link: { text: "Open", href: "/guide", target: "_blank" } },
  };
  await settle();

  expect(document.querySelector(".VPBanner a")?.getAttribute("target")).toBe("_blank");

  current.page.value.frontmatter = {
    banner: { link: { text: "Open", href: "/guide", target: "named-window" } },
  };
  await settle();

  expect(document.querySelector(".VPBanner a")?.getAttribute("target")).toBe("named-window");
});

test("supports page and content positions without changing content-position nav height", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, position: "page-top" }];
  const wrapper = mount(BannerLayout, { attachTo: document.body });
  wrappers.push(wrapper);
  await settle();

  expect(document.querySelector(".Layout")?.getAttribute("data-vp-banner-position")).toBe(
    "page-top",
  );
  expect(document.querySelector(".VPBanner > .content.page-top")).not.toBeNull();

  current.theme.value.banner.rules = [{ ...banner, position: "page-bottom" }];
  await settle();

  expect(document.querySelector(".VPBanner > .content.page-bottom")).not.toBeNull();

  current.theme.value.banner.rules = [{ ...banner, position: "content-bottom" }];
  await settle();

  expect(document.querySelector("#VPContent .VPBanner > .content.content-bottom")).not.toBeNull();
  expect(
    document.querySelector<HTMLElement>(".Layout")!.style.getPropertyValue("--vp-nav-height"),
  ).toBe("");
});

test("server rendering does not access browser lifecycle APIs", async () => {
  const current = data();
  current.theme.value.banner.rules = [{ ...banner, dismissible: true }];
  const getItem = vi.spyOn(Storage.prototype, "getItem");
  const result = await renderToString(
    h(BannerLayout, null, {
      icon: ({ banner: notice }: { banner: ResolvedBanner }) =>
        h("span", { "data-icon-for": notice.id }),
    }),
  );

  expect(result).toContain('class="VPBanner"');
  expect(result).toContain('class="content brand soft nav-bottom"');
  expect(result).toContain("data-dismissal-pending");
  expect(result).toContain('aria-label="Dismiss announcement"');
  expect(result).toContain('data-icon-for="notice"');
  expect(result).toContain("&lt;script&gt;");
  expect(getItem).not.toHaveBeenCalled();

  current.theme.value.banner.rules = [{ ...banner, dismissible: false }];
  const nonDismissible = await renderToString(h(BannerLayout));

  expect(nonDismissible).not.toContain("data-dismissal-pending");
});
