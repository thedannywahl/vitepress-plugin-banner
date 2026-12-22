import postcss from "postcss";
import { describe, expect, it } from "vite-plus/test";

import { expandTheme, pruneTheme, themeCss } from "../docs/.vitepress/plugins/pantoken-theme";

describe("documentation Pantoken theme", () => {
  it("expands the theme directive with honey colors and both home backgrounds", async () => {
    const result = await postcss([expandTheme()]).process("@pantoken-theme;", {
      from: undefined,
    });
    const backgrounds: string[] = [];
    const patterns: string[] = [];
    result.root.walkDecls("--vp-home-bg-image", (declaration) => {
      backgrounds.push(declaration.value);
    });
    result.root.walkDecls("--vp-home-pattern-image", (declaration) => {
      patterns.push(declaration.value);
    });

    expect(result.css).not.toContain("@pantoken-theme");
    expect(result.css).toContain("--instui-primitive-color-honey-honey120");
    expect(result.css).toContain("--vp-c-brand-1");
    expect(result.css).not.toContain("--vp-c-bg:");
    expect(result.css).not.toContain("--vp-font-family-base:");
    expect(backgrounds).toHaveLength(2);
    expect(backgrounds[0]).not.toBe(backgrounds[1]);
    expect(patterns).toHaveLength(2);
    expect(patterns[0]).not.toBe(patterns[1]);

    for (const pattern of patterns) {
      expect(decodeURIComponent(pattern)).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    }
  });

  it("reports missing source colors instead of generating an invalid background", () => {
    expect(() => themeCss([])).toThrow("Missing literal Pantoken honey");
  });

  it("prunes unused Pantoken tokens while retaining indirect public theme dependencies", async () => {
    const css = await pruneTheme(`
      :root {
        --instui-used: #855f02;
        --instui-unused: red;
        --vp-c-brand-1: var(--instui-used);
        --consumer-brand: var(--vp-c-brand-1);
      }
    `);

    expect(css).toContain("--instui-used:");
    expect(css).toContain("--vp-c-brand-1:");
    expect(css).toContain("--consumer-brand:");
    expect(css).not.toContain("--instui-unused:");
    expect(css).not.toContain("color: var(");
  });
});
