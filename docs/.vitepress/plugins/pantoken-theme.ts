import { toCss } from "@pantoken/css";
import { pruneCustomProps } from "@pantoken/plugin-prune-custom-props";
import type { Token } from "@pantoken/tokens";
import { byTheme } from "@pantoken/tokens";
import { VITEPRESS_TO_INSTUI } from "@pantoken/vitepress";
import postcss, {
  decl as createDeclaration,
  parse as parsePostcss,
  rule as createRule,
} from "postcss";
import type { Plugin as PostcssPlugin } from "postcss";
import type { Plugin } from "vite-plus";

const honeyPrefix = "--instui-primitive-color-honey-honey";
const hexColor = /^#[0-9a-f]{6}$/iu;

export function themeCss(tokens: readonly Token[] = byTheme("rebrand")): string {
  const honey = tokens.filter((token) => token.name.startsWith(honeyPrefix));
  const values = new Map(honey.map((token) => [token.name, token.value]));
  const color = (step: number): string => {
    const value = values.get(`${honeyPrefix}${step}`);
    if (!value || !hexColor.test(value)) {
      throw new Error(`Missing literal Pantoken honey ${step}`);
    }
    return value;
  };
  const bridge = createRule({ selector: ":root" });
  for (const [property, token] of Object.entries(VITEPRESS_TO_INSTUI)) {
    if (property.startsWith("--vp-c-brand-")) {
      bridge.append(createDeclaration({ prop: property, value: `var(${token})` }));
    }
  }
  const background = (dark: boolean): string => {
    const accent = color(dark ? 50 : 120);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="144" viewBox="0 0 320 144"><g fill="none" stroke="${accent}" stroke-width="2" opacity="0.5"><path d="M20 17h214l-15 19 15 19H20zM86 89h214l-15 19 15 19H86z"/><circle cx="42" cy="36" r="5"/><circle cx="108" cy="108" r="5"/><path d="M60 32h94M60 40h64M126 104h94M126 112h64" stroke-linecap="round"/></g></svg>`;
    return `--vp-home-pattern-image: url("data:image/svg+xml,${encodeURIComponent(svg)}"); --vp-home-bg-image: linear-gradient(135deg, ${color(dark ? 200 : 10)}, ${color(dark ? 190 : 20)});`;
  };
  return `${toCss(honey, { declareAll: true })}
${bridge.toString()}
:root { ${background(false)} }
.dark { ${background(true)} }`;
}

export function expandTheme(): PostcssPlugin {
  return {
    postcssPlugin: "banner-pantoken-theme",
    AtRule: {
      "pantoken-theme": (rule) => {
        rule.replaceWith(
          parsePostcss(themeCss(), { from: rule.source?.input.file ?? "pantoken-theme.css" }),
        );
      },
    },
  };
}

export async function pruneTheme(source: string): Promise<string> {
  const root = parsePostcss(source);
  const preserved = new Set<string>();
  root.walkDecls((declaration) => {
    if (declaration.prop.startsWith("--") && !declaration.prop.startsWith("--instui-")) {
      preserved.add(declaration.prop);
    }
  });
  // Keep public VitePress tokens and their Pantoken dependencies even when consumers live in JS.
  const consumers = createRule({ selector: ":root" });
  for (const name of preserved) {
    consumers.append(createDeclaration({ prop: "color", value: `var(${name})` }));
  }
  root.append(consumers);
  await postcss([pruneCustomProps()]).process(root, { from: undefined });
  consumers.remove();
  return root.toString();
}

export function pruneThemeBundle(): Plugin {
  return {
    name: "banner-prune-pantoken",
    apply: "build",
    generateBundle: {
      order: "post",
      async handler(_options, bundle) {
        const styles = Object.values(bundle).filter(
          (output) => output.type === "asset" && output.fileName.endsWith(".css"),
        );
        if (styles.length > 1) throw new Error("Pantoken pruning requires composed CSS");
        const [style] = styles;
        if (style?.type !== "asset") return;
        const source =
          typeof style.source === "string" ? style.source : new TextDecoder().decode(style.source);
        style.source = await pruneTheme(source);
      },
    },
  };
}
