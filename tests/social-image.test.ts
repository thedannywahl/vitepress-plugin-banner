import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "vite-plus/test";

import site from "../docs/.vitepress/config";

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
