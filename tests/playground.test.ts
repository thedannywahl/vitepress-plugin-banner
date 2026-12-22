import { describe, expect, it } from "vite-plus/test";

import { highlightCode } from "../docs/.vitepress/theme/highlight-code";
import {
  defaultRule,
  formatBannerConfig,
  formatBannerDom,
  highlightJson,
  playgroundError,
} from "../docs/.vitepress/theme/playground";

describe("playground advanced highlighting", () => {
  it.each([
    ["css", ".VPBanner {\n  color: red;\n}\n"],
    ["html", '<div class="VPBanner">\n  &lt;script&gt;not HTML&lt;/script&gt;\n</div>'],
  ] as const)("highlights %s with both themes without changing the source", (language, source) => {
    const lines = highlightCode(source, language);
    const tokens = lines.flat();

    expect(lines.map((line) => line.map((token) => token.content).join("")).join("\n")).toBe(
      source,
    );
    expect(new Set(tokens.map((token) => token.htmlStyle?.["--shiki-light"])).size).toBeGreaterThan(
      1,
    );
    expect(new Set(tokens.map((token) => token.htmlStyle?.["--shiki-dark"])).size).toBeGreaterThan(
      1,
    );
  });
});

describe("playground DOM reference", () => {
  it("formats nested banner markup, void images, and SVG while omitting Vue comments", () => {
    const banner = document.createElement("div");
    banner.className = "VPBanner";
    banner.innerHTML =
      '<!--teleport--><div class="content" data-banner-id="notice"><img src="/notice.svg"><span class="label">News: </span>Read more<svg viewBox="0 0 24 24"><path d="M1 2"></path></svg></div>';

    expect(formatBannerDom(banner)).toBe(`<div class="VPBanner">
  <div class="content" data-banner-id="notice">
    <img src="/notice.svg">
    <span class="label">News: </span>
    Read more
    <svg viewBox="0 0 24 24">
      <path d="M1 2"></path>
    </svg>
  </div>
</div>`);
  });

  it("escapes text and attribute values so the reference remains valid markup", () => {
    const banner = document.createElement("div");
    banner.setAttribute("data-banner-id", 'A "quote" & <tag>');
    banner.textContent = "<script>not HTML</script>";

    expect(formatBannerDom(banner)).toBe(
      '<div data-banner-id="A &quot;quote&quot; &amp; &lt;tag&gt;">&lt;script&gt;not HTML&lt;/script&gt;</div>',
    );
  });
});

/* oxlint-disable eslint/no-script-url -- Test rejected input, not navigation. */
describe("playground IDs", () => {
  it.each(["", "   ", "\t"])("rejects blank IDs: %j", (id) => {
    expect(playgroundError({ ...defaultRule(), id })).toContain("ID");
  });

  it.each(["release-news", 'A "quoted" ID / 2', "  release news  "])(
    "accepts non-blank IDs without imposing extra character restrictions: %j",
    (id) => {
      const banner = { rules: [{ ...defaultRule(), id }] };
      const snippet = formatBannerConfig(banner);

      expect(playgroundError(banner.rules[0])).toBe("");
      expect(JSON.parse(`{${snippet}}`)).toEqual({ banner });
    },
  );
});

describe("playground input", () => {
  it.each([
    "/guide/getting-started",
    "../guide",
    "https://example.com/a%20page",
    "mailto:docs@example.com",
  ])("accepts supported link destinations: %s", (href) => {
    expect(playgroundError({ ...defaultRule(), link: { text: "Read", href } })).toBe("");
  });

  it.each([
    "javascript:alert(1)",
    "//example.com",
    "/a page",
    String.raw`/a\page`,
    "https://[",
    "https://example.com/\u0000",
  ])("reports invalid links before they reach the layout: %s", (href) => {
    expect(playgroundError({ ...defaultRule(), link: { text: "Read", href } })).toContain(
      "destination",
    );
  });

  it.each(["/icons/notice.svg", "https://example.com/icon.svg", "simple-icons:github"])(
    "accepts supported icons: %s",
    (icon) => {
      expect(playgroundError({ ...defaultRule(), icon })).toBe("");
    },
  );

  it.each(["mailto:docs@example.com", "Javascript:alert", "https://[", "data:image/svg+xml,test"])(
    "reports invalid icons: %s",
    (icon) => {
      expect(playgroundError({ ...defaultRule(), icon })).toContain("image");
    },
  );

  it("reports missing copy and dismissal labels even while dismissal is disabled", () => {
    expect(playgroundError({ ...defaultRule(), message: " " })).toContain("message");
    expect(playgroundError({ ...defaultRule(), dismissLabel: "" })).toContain("dismiss label");
  });
});

describe("playground configuration", () => {
  it("formats a banner property for pasting directly inside themeConfig", () => {
    const banner = { rules: [{ ...defaultRule(), message: 'A "quoted" message\nwith a newline' }] };
    const snippet = formatBannerConfig(banner);

    expect(snippet.startsWith('"banner": {\n  "rules": [')).toBe(true);
    expect(JSON.parse(`{${snippet}}`)).toEqual({ banner });
    expect(
      highlightJson(snippet)
        .map((token) => token.text)
        .join(""),
    ).toBe(snippet);
  });

  it("formats disabled banners without an enclosing object", () => {
    expect(formatBannerConfig(false)).toBe('"banner": false');
  });

  it("preserves JSON while distinguishing keys, escaped strings, and literals", () => {
    const message = String.raw`A "quoted" \ value: <tag>`;
    const json = JSON.stringify({ message, enabled: false, count: 2 });
    const tokens = highlightJson(json);

    expect(tokens.map((token) => token.text).join("")).toBe(json);
    expect(tokens).toContainEqual({ text: '"message"', kind: "key" });
    expect(tokens).toContainEqual({ text: JSON.stringify(message), kind: "string" });
    expect(tokens).toContainEqual({ text: "false", kind: "literal" });
    expect(tokens).toContainEqual({ text: "2", kind: "literal" });
  });
});
