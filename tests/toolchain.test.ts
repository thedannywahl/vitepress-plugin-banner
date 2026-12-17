import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { expect, test } from "vite-plus/test";

function lintDocument(filename: string, input: string) {
  return spawnSync(
    "vp",
    [
      "exec",
      "eslint",
      "--flag",
      "unstable_native_nodejs_ts_config",
      "--config",
      "eslint.config.mts",
      "--max-warnings",
      "0",
      "--stdin",
      "--stdin-filename",
      filename,
    ],
    { cwd: process.cwd(), encoding: "utf8", input },
  );
}

test("type-aware and regex correctness checks are enabled", () => {
  const result = spawnSync("vp", ["lint", "--print-config", "src/index.ts"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });

  expect(result.status).toBe(0);
  expect(result.stdout).toContain('"typeAware": true');
  expect(result.stdout).toContain('"typeCheck": true');
  expect(result.stdout).toContain('"typescript/no-floating-promises": "deny"');
  expect(result.stdout).toContain('"regexp/no-super-linear-backtracking": "deny"');
  expect(result.stdout).toContain('"tsdoc-public/require": "deny"');
});

test("rejects duplicate JSON keys while allowing JSONC comments", () => {
  const duplicate = lintDocument("package.json", '{"name":"one","name":"two"}');

  expect(duplicate.status).toBe(1);
  expect(duplicate.stdout).toContain("json/no-duplicate-keys");

  const jsonc = lintDocument("tsconfig.json", '{\n// comment\n"compilerOptions": {},\n}');

  expect(jsonc.status).toBe(0);
  expect(jsonc.stderr).toBe("");
});

test("formats cssdoc JSONC without trailing commas while preserving valid comments", () => {
  const formatted = spawnSync("vp", ["fmt", "--stdin-filepath=cssdoc.jsonc"], {
    cwd: process.cwd(),
    encoding: "utf8",
    input: '{\n// Configuration\n"rules": {"missing-summary": "error",},\n}',
  });

  expect(formatted.status).toBe(0);
  expect(formatted.stdout).toContain("// Configuration");
  expect(formatted.stdout).not.toMatch(/,\s*[}\]]/u);
  expect(lintDocument("cssdoc.jsonc", formatted.stdout).status).toBe(0);
});

test("lints CSS documentation using the project cssdoc config", () => {
  const missingSummary = lintDocument(
    "src/example.css",
    "/** @component test */\n.test { color: red; }\n",
  );

  expect(missingSummary.status).toBe(1);
  expect(missingSummary.stdout).toContain("missing-summary");

  const valid = lintDocument(
    "src/example.css",
    "/**\n * @component test - A test component.\n */\n.test { color: red; }\n",
  );

  expect(valid.status).toBe(0);

  const invalidCss = lintDocument("src/example.css", ".test { colr: red; }\n");

  expect(invalidCss.status).toBe(1);
  expect(invalidCss.stdout).toContain("css/no-invalid-properties");
});

test("the unstyled message part has a targeted, self-checking cssdoc exception", () => {
  const css = readFileSync("src/style.css", "utf8");

  expect(lintDocument("src/style.css", css).status).toBe(0);

  const missingPart = lintDocument(
    "src/style.css",
    css.replace(" * @part .link", " * @part .missing — An undefined part.\n * @part .link"),
  );

  expect(missingPart.status).toBe(1);
  expect(missingPart.stdout).toContain("surface-not-found");

  const styledMessage = lintDocument(
    "src/style.css",
    css.replace("    :is(.label, .link)", "    .message { color: red; }\n    :is(.label, .link)"),
  );

  expect(styledMessage.status).toBe(1);
  expect(styledMessage.stdout).toContain("cssdoc-directive");
});

test("rejects empty Markdown links", () => {
  const invalid = lintDocument("README.md", "# Title\n\n[link]()\n");

  expect(invalid.status).toBe(1);
  expect(invalid.stdout).toContain("markdown/no-empty-links");
});
