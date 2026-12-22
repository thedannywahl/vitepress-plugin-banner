import { describe, expect, it } from "vite-plus/test";

import { defaultRule, highlightJson, playgroundError } from "../docs/.vitepress/theme/playground";

/* oxlint-disable eslint/no-script-url -- Test rejected input, not navigation. */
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

describe("playground configuration highlighting", () => {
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
