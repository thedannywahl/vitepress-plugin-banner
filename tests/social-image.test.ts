import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "vite-plus/test";

import site from "../docs/.vitepress/config";

test.each(["light", "dark"] as const)(
  "extracts the %s header logo from the social artwork",
  (mode) => {
    const logo: unknown = site.themeConfig?.logo;
    if (typeof logo !== "object" || logo === null || !("light" in logo) || !("dark" in logo)) {
      throw new Error("Missing theme-aware header logo");
    }
    const source = logo[mode];
    if (typeof source !== "string") throw new TypeError("Missing header logo path");
    const parseSvg = (file: string) =>
      new DOMParser().parseFromString(readFileSync(file, "utf8"), "image/svg+xml");
    const original = parseSvg(path.resolve(`docs/public/social/banner-${mode}.svg`));
    const icon = parseSvg(path.resolve("docs/public", source.slice(1)));
    const tile = original.querySelector("rect[rx]");
    if (!tile) throw new Error("Missing social artwork icon");

    expect(icon.documentElement.getAttribute("viewBox")).toBe(
      ["x", "y", "width", "height"].map((attribute) => tile.getAttribute(attribute)).join(" "),
    );
    expect(icon.querySelector("rect")?.isEqualNode(tile)).toBe(true);
    expect(icon.querySelector("g")?.isEqualNode(tile.nextElementSibling)).toBe(true);
  },
);

test("points social metadata to the published PNG with matching dimensions", () => {
  const meta = (key: string) =>
    site.head?.find(
      ([tag, attributes]) => tag === "meta" && (attributes.property ?? attributes.name) === key,
    )?.[1].content;
  const image = meta("og:image");
  if (!image) throw new Error("Missing Open Graph image");

  const url = new URL(image);
  const base = site.base ?? "/";

  expect(url.protocol).toBe("https:");
  expect(url.pathname.startsWith(base)).toBe(true);
  expect(meta("twitter:image")).toBe(image);
  expect(meta("og:image:alt") ?? "").not.toBe("");

  const png = readFileSync(path.resolve("docs/public", url.pathname.slice(base.length)));

  expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(png.readUInt32BE(16)).toBe(Number(meta("og:image:width")));
  expect(png.readUInt32BE(20)).toBe(Number(meta("og:image:height")));
});
