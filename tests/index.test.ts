import { spawnSync } from "node:child_process";

import { expect, test } from "vite-plus/test";
import type { PageData } from "vitepress";

import { normalizePath, resolveBanner } from "../src/resolve.ts";
import type { BannerConfig, BannerContext } from "../src/types.ts";

test("the sole public entry imports safely in Node without evaluating the client or CSS", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    const api = await import("vitepress-plugin-banner");
    if (JSON.stringify(Object.keys(api)) !== '["banner"]') throw new Error("Unexpected runtime exports");
    if (typeof api.banner !== "function" || !api.banner.Layout) throw new Error("Missing banner integration");
    for (const path of ["plugin", "style.css", "package.json"]) {
      try {
        import.meta.resolve("vitepress-plugin-banner/" + path);
        throw new Error("Public subpath: " + path);
      } catch (error) {
        if (error.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw error;
      }
    }
  `,
    ],
    { encoding: "utf8" },
  );

  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
});

function context(path = "/guide/start", layout: unknown = "doc", banner?: unknown): BannerContext {
  return {
    path: normalizePath(path),
    layout,
    locale: "root",
    theme: {},
    site: {
      base: "/",
      lang: "en-US",
      dir: "ltr",
      title: "",
      description: "",
      head: [],
      appearance: true,
      themeConfig: {},
      locales: {},
      router: { prefetchLinks: true },
    },
    page: {
      relativePath: "guide/start.md",
      filePath: "guide/start.md",
      title: "",
      description: "",
      headers: [],
      frontmatter: { banner },
    } satisfies PageData,
  };
}
const first = { id: "first", message: "First" };
const second = { id: "second", message: "Second" };

test("first eligible rule wins, with segment-aware includes and exclusions", () => {
  const config = {
    rules: [{ ...first, when: { prefixes: ["/guide"], excludePaths: ["/guide/skip"] } }, second],
  };

  expect(resolveBanner(config, context())?.id).toBe("first");
  expect(resolveBanner(config, context("/guidelines"))?.id).toBe("second");
  expect(resolveBanner(config, context("/guide/skip.html"))?.id).toBe("second");
  expect(resolveBanner({ rules: [{ ...first, enabled: false }, second] }, context())?.id).toBe(
    "second",
  );
});

test("normalizes index, base, html, encoded paths, and exact matching", () => {
  expect(normalizePath("/base/fr/index.html?x=1#title", "/base/")).toBe("/fr");
  expect(normalizePath("fr/caf%C3%A9.md")).toBe("/fr/café");
  expect(
    resolveBanner({ rules: [{ ...first, when: { paths: ["/guide/start.html"] } }] }, context())?.id,
  ).toBe("first");
});

test("filters layouts and unsupported pages without inventing a banner", () => {
  expect(resolveBanner(undefined, context())).toBeUndefined();

  for (const layout of ["home", "page", "doc"]) {
    expect(resolveBanner({ rules: [first] }, context("/", layout))?.id).toBe("first");
  }
  for (const layout of [false, "custom"]) {
    expect(resolveBanner({ rules: [first] }, context("/", layout))).toBeUndefined();
  }

  expect(
    resolveBanner({ rules: [{ ...first, when: { layouts: ["home"] } }] }, context()),
  ).toBeUndefined();

  const missing = context();
  missing.page.isNotFound = true;

  expect(resolveBanner({ rules: [first] }, missing)).toBeUndefined();
});

test("frontmatter overrides selected rules, disables, or defines a page-only banner", () => {
  expect(resolveBanner({ rules: [first] }, context("/", "home", false))).toBeUndefined();
  expect(
    resolveBanner(
      { rules: [first] },
      context("/", "home", { message: "Override", position: "content-top" }),
    ),
  ).toMatchObject({ id: "first", message: "Override", position: "content-top" });
  expect(resolveBanner(undefined, context("/", "page", { message: "Page" }))).toMatchObject({
    id: "page",
    message: "Page",
  });
  expect(() => resolveBanner(undefined, context("/", "page", { label: "Incomplete" }))).toThrow(
    "message",
  );
});

test("resolves dismissal settings with defaults and frontmatter overrides", () => {
  expect(resolveBanner({ rules: [first] }, context())).toMatchObject({
    dismissible: false,
    dismissalStorage: "local",
    dismissLabel: "Dismiss announcement",
  });
  expect(
    resolveBanner(
      { rules: [{ ...first, dismissible: true, dismissalStorage: "session" }] },
      context(),
    ),
  ).toMatchObject({ dismissible: true, dismissalStorage: "session" });
  expect(
    resolveBanner(
      { rules: [{ ...first, dismissible: true, dismissalStorage: "session" }] },
      context("/", "doc", {
        dismissible: false,
        dismissalStorage: "local",
        dismissLabel: "Masquer l’annonce",
      }),
    ),
  ).toMatchObject({
    dismissible: false,
    dismissalStorage: "local",
    dismissLabel: "Masquer l’annonce",
  });
  expect(
    resolveBanner(undefined, context("/", "page", { message: "Page", dismissible: true })),
  ).toMatchObject({ id: "page", dismissible: true, dismissalStorage: "local" });
});

test("rejects malformed dismissal settings in rules and frontmatter", () => {
  for (const [field, value, message] of [
    ["dismissible", "yes", "dismissible must be boolean"],
    ["dismissalStorage", "tab", "dismissalStorage must be local or session"],
    ["dismissLabel", " ", "dismissLabel must be a nonempty string"],
  ] as const) {
    const invalid = { ...first };
    Reflect.set(invalid, field, value);
    const override = {};
    Reflect.set(override, field, value);

    expect(() => resolveBanner({ rules: [invalid] }, context())).toThrow(message);
    expect(() => resolveBanner({ rules: [first] }, context("/", "doc", override))).toThrow(message);
  }
});

test("consumer resolver can reject a rule or supply a reactive link", () => {
  expect(
    resolveBanner({ rules: [first, second] }, context(), (rule) =>
      rule.id === "first" ? false : { ...rule, link: { text: "Read", href: "/current" } },
    ),
  ).toMatchObject({ id: "second", link: { href: "/current" } });
});

test("validates optional link targets in rules and frontmatter", () => {
  const link = { text: "Read", href: "/guide", target: "_blank" };

  expect(resolveBanner({ rules: [{ ...first, link }] }, context())?.link).toEqual(link);
  expect(resolveBanner({ rules: [first] }, context("/", "doc", { link }))?.link).toEqual(link);
  expect(() =>
    resolveBanner({ rules: [first] }, context("/", "doc", { link: { ...link, target: null } })),
  ).toThrow("link.target must be a string");

  const invalid = { ...link };
  Reflect.set(invalid, "target", 1);

  expect(() => resolveBanner({ rules: [{ ...first, link: invalid }] }, context())).toThrow(
    "link.target must be a string",
  );
});

test("validates all rules, duplicate IDs, variants, filters, and unsafe links", () => {
  expect(() => resolveBanner({ rules: [first, first] }, context())).toThrow("Duplicate");

  for (const [override, message] of [
    [{ color: "unknown" }, "Unknown color"],
    [{ variant: "unknown" }, "variant must be soft or solid"],
    [{ when: { layouts: ["unknown"] } }, "when.layouts supports"],
  ] as const) {
    expect(() => resolveBanner({ rules: [first] }, context("/", "doc", override))).toThrow(message);
  }
  for (const href of [
    /* oxlint-disable eslint/no-script-url */
    "javascript:alert(1)",
    /* oxlint-enable eslint/no-script-url */
    "//evil.test",
    "/bad\npath",
    String.raw`\\evil.test`,
  ]) {
    expect(() =>
      resolveBanner({ rules: [{ ...first, link: { text: "Bad", href } }] }, context()),
    ).toThrow(TypeError);
  }
  for (const href of ["/guide", "../guide", "https://example.com", "mailto:docs@example.com"]) {
    expect(
      resolveBanner({ rules: [{ ...first, link: { text: "Read", href } }] }, context())?.link?.href,
    ).toBe(href);
  }
});

test("navbar:false hides navbar banners but not content banners", () => {
  const data = context();
  data.page.frontmatter.navbar = false;

  expect(resolveBanner({ rules: [first] }, data)).toBeUndefined();
  expect(resolveBanner({ position: "nav-top", rules: [first] }, data)).toBeUndefined();

  for (const position of ["page-top", "page-bottom"] as const) {
    expect(resolveBanner({ position, rules: [first] }, data)?.position).toBe(position);
  }

  expect(resolveBanner({ position: "content-bottom", rules: [first] }, data)?.position).toBe(
    "content-bottom",
  );
});

test("rejects the old navbar position names", () => {
  for (const position of ["above-nav", "below-nav"]) {
    expect(() => resolveBanner({ rules: [first] }, context("/", "doc", { position }))).toThrow(
      "position",
    );
  }
});

test("resolves and validates announcement roles at global, rule, and page levels", () => {
  expect(resolveBanner({ rules: [first] }, context())?.role).toBe("status");
  expect(resolveBanner(false, context("/", "doc", { message: "Page" }))?.role).toBe("status");
  expect(resolveBanner({ role: false, rules: [first] }, context())?.role).toBe(false);
  expect(
    resolveBanner({ role: false, rules: [{ ...first, role: "alert" }] }, context())?.role,
  ).toBe("alert");
  expect(
    resolveBanner(
      { role: "alert", rules: [{ ...first, role: "status" }] },
      context("/", "doc", { role: false }),
    )?.role,
  ).toBe(false);

  const invalidGlobal: BannerConfig = { rules: [first] };
  Reflect.set(invalidGlobal, "role", "invalid");

  expect(() => resolveBanner(invalidGlobal, context())).toThrow("role");

  const invalidRule = { ...first };
  Reflect.set(invalidRule, "role", true);

  expect(() => resolveBanner({ rules: [invalidRule] }, context())).toThrow("role");
  expect(() => resolveBanner({ rules: [first] }, context("/", "doc", { role: null }))).toThrow(
    "role",
  );
});

test("accepts native themeable images and rejects malformed or unsafe icon configuration", () => {
  for (const icon of [
    "simple-icons:github",
    "/icon.svg",
    { src: "/icon.svg", alt: "Status" },
    { light: "/light.svg", dark: "https://example.com/dark.svg", alt: "" },
    false,
  ]) {
    expect(resolveBanner({ rules: [first] }, context("/", "doc", { icon }))?.icon).toEqual(icon);
  }
  for (const icon of [
    "",
    null,
    true,
    {},
    { light: "/light.svg" },
    { src: 1 },
    { src: "/icon.svg", alt: 1 },
    /* oxlint-disable eslint/no-script-url */
    "javascript:alert(1)",
    /* oxlint-enable eslint/no-script-url */
    "//example.com/icon.svg",
    "mailto:icon@example.com",
    "/bad\nicon",
    { light: "/light.svg", dark: "data:image/svg+xml,bad" },
  ]) {
    expect(() => resolveBanner({ rules: [first] }, context("/", "doc", { icon }))).toThrow("icon");
  }
});
