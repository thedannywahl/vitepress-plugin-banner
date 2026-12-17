import cssdoc from "@cssdoc/eslint-plugin";
import css from "@eslint/css";
import json from "@eslint/json";
import markdown from "@eslint/markdown";
import type { Linter } from "eslint";
import { defineConfig } from "eslint/config";

const jsonRules = {
  "json/no-duplicate-keys": "error",
  "json/no-unsafe-values": "error",
} satisfies Linter.RulesRecord;

export default defineConfig([
  {
    ignores: [
      "**/*.{js,mjs,cjs}",
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/.vitepress/cache/**",
      "**/.vitepress/dist/**",
    ],
  },
  {
    files: ["**/*.json"],
    plugins: { json },
    language: "json/json",
    rules: jsonRules,
  },
  {
    files: ["**/*.jsonc", "**/.vscode/*.json", "**/tsconfig*.json"],
    plugins: { json },
    language: "json/jsonc",
    languageOptions: { allowTrailingCommas: true },
    rules: jsonRules,
  },
  {
    files: ["**/*.css"],
    plugins: {
      css,
      cssdoc,
    },
    language: "css/css",
    rules: {
      ...css.configs.recommended.rules,
      // VitePress and consumers define custom properties outside this stylesheet.
      "css/no-invalid-properties": ["error", { allowUnknownVariables: true }],
      // The plugin intentionally uses native CSS scoping.
      "css/use-baseline": ["error", { allowAtRules: ["scope"] }],
      "cssdoc/doc-errors": "error",
      "cssdoc/doc-warnings": "warn",
    },
  },
  {
    files: ["**/*.md"],
    plugins: { markdown },
    language: "markdown/gfm",
    languageOptions: { frontmatter: "yaml" },
    rules: {
      "markdown/fenced-code-language": "warn",
      "markdown/heading-increment": ["warn", { frontmatterTitle: "" }],
      "markdown/no-duplicate-definitions": "error",
      "markdown/no-empty-definitions": "error",
      "markdown/no-empty-images": "error",
      "markdown/no-empty-links": "error",
      "markdown/no-invalid-label-refs": "error",
      "markdown/no-missing-atx-heading-space": ["warn", { checkClosedHeadings: true }],
      "markdown/no-missing-label-refs": "error",
      "markdown/no-missing-link-fragments": "error",
      "markdown/no-multiple-h1": ["warn", { frontmatterTitle: "" }],
      "markdown/no-reversed-media-syntax": "error",
      "markdown/no-space-in-emphasis": "warn",
      "markdown/no-unused-definitions": "warn",
      "markdown/require-alt-text": "warn",
      "markdown/table-column-count": "error",
    },
  },
]);
