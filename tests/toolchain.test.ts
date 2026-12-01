import { spawnSync } from "node:child_process";

import { expect, test } from "vite-plus/test";

function lintDocument(filename: string, input: string) {
  return spawnSync(
    "vp",
    ["exec", "eslint", "--config", "eslint.config.mjs", "--stdin", "--stdin-filename", filename],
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

test("rejects empty Markdown links", () => {
  const invalid = lintDocument("README.md", "# Title\n\n[link]()\n");
  expect(invalid.status).toBe(1);
  expect(invalid.stdout).toContain("markdown/no-empty-links");
});
