import { expect, test } from "vite-plus/test";

import { resolveFeatureIcons } from "../docs/.vitepress/plugins/feature-icons";

test.each(["panels-top-left", "sliders-horizontal", "contrast", "accessibility"])(
  "renders lucide:%s as visible, theme-aware SVG geometry",
  (name) => {
    const features = [{ title: "Feature", icon: `lucide:${name}` }];
    resolveFeatureIcons(features);
    const svg = new DOMParser().parseFromString(features[0].icon, "image/svg+xml").documentElement;

    expect(svg.localName).toBe("svg");
    expect(svg.querySelectorAll("path, rect, circle, line").length).toBeGreaterThan(0);
    expect(svg.outerHTML).toContain("currentColor");
    expect(svg.getAttribute("width")).toBe("24");
    expect(svg.getAttribute("height")).toBe("24");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(features[0].title).toBe("Feature");
  },
);

test("leaves other feature icons and pages without features unchanged", () => {
  const features = [{ icon: "<svg></svg>" }, { icon: { src: "/icon.svg" } }, { title: "No icon" }];
  const original = structuredClone(features);
  resolveFeatureIcons(features);

  expect(features).toEqual(original);
  expect(() => {
    resolveFeatureIcons(null);
  }).not.toThrow();
});

test.each(["not-a-real-icon", "constructor"])(
  "reports missing icon %s instead of rendering an invisible placeholder",
  (name) => {
    expect(() => {
      resolveFeatureIcons([{ icon: `lucide:${name}` }]);
    }).toThrow("Unknown Lucide feature icon");
  },
);
