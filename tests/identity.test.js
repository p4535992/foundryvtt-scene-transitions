/**
 * Exercise module identity and language validation.
 * @module
 */

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { runBuild } from "../build/build.js";
import { PROJECT_ROOT } from "../build/config.js";
import { parseLanguageFile } from "../build/verify-package.js";
import { validateProjectIdentity } from "../build/identity.js";

/**
 * Create the isolated state shared by this suite.
 * @param {import("node:test").TestContext} t
 * @param {{constants?: Record<string, unknown>, packageJson?: Record<string, unknown>}} [options]
 */
async function fixture(t, { constants = {}, packageJson = {} } = {}) {
  const parent = path.join(PROJECT_ROOT, ".test-tmp");
  await fs.mkdir(parent, { recursive: true });
  const root = await fs.mkdtemp(path.join(parent, "identity-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, "src", "scripts"), { recursive: true });
  await fs.writeFile(
    path.join(root, "src", "module.json"),
    JSON.stringify({ id: "identity-fixture", title: "Identity Fixture", version: "1.0.0" }),
  );
  await fs.writeFile(
    path.join(root, "package.json"),
    JSON.stringify({
      name: "identity-fixture",
      version: "1.0.0",
      type: "module",
      main: "module.js",
      license: "SEE LICENSE IN LICENSE",
      ...packageJson,
    }),
  );
  const values = {
    MODULE_ID: "identity-fixture",
    MODULE_TITLE: "Identity Fixture",
    MODULE_VERSION: "1.0.0",
    MODULE_PATH: "modules/identity-fixture",
    ...constants,
  };
  await fs.writeFile(
    path.join(root, "src", "scripts", "constants.js"),
    Object.entries(values)
      .map(([key, value]) => `export const ${key} = ${JSON.stringify(value)};`)
      .join("\n") + "\n",
  );
  return root;
}

test("literal project identity validates without Foundry globals or manifest imports", async (t) => {
  const projectRoot = await fixture(t);
  const result = await validateProjectIdentity({ projectRoot });
  assert.equal(result.constants.MODULE_ID, result.manifest.id);
  assert.equal(result.constants.MODULE_TITLE, result.manifest.title);
  assert.equal(result.constants.MODULE_VERSION, result.packageJson.version);
});

test("identity validation identifies each conflicting project field", async (t) => {
  const cases = [
    { constants: { MODULE_ID: "another-module" }, message: /MODULE_ID must match/ },
    { constants: { MODULE_TITLE: "Another Title" }, message: /MODULE_TITLE must match/ },
    { constants: { MODULE_VERSION: "2.0.0" }, message: /MODULE_VERSION must match/ },
    { constants: { MODULE_PATH: "modules/another-module" }, message: /MODULE_PATH must derive/ },
    { packageJson: { name: "another-module" }, message: /package.json name must match/ },
    { packageJson: { version: "2.0.0" }, message: /package.json version must match/ },
    { packageJson: { main: "src/module.js" }, message: /main must be module.js/ },
    { packageJson: { license: "MIT" }, message: /license must be SEE LICENSE IN LICENSE/ },
  ];
  for (const entry of cases) {
    await t.test(String(entry.message), async (t) => {
      const projectRoot = await fixture(t, entry);
      await assert.rejects(validateProjectIdentity({ projectRoot }), entry.message);
    });
  }
});

test("translations use the manifest ID as their only root and preserve literal text", () => {
  const value = { "my-module": { Title: "Settings", Literal: "old-module", Nested: { "my-module": "Text" } } };
  assert.deepEqual(parseLanguageFile(JSON.stringify(value), "my-module", "lang/en.json"), value);
});

test("translations reject missing, stale, additional and non-object roots", () => {
  for (const value of [
    null,
    {},
    [],
    { "old-module": {} },
    { "my-module": {}, other: {} },
    { "my-module": [] },
    { "my-module": "text" },
  ]) {
    assert.throws(
      () => parseLanguageFile(JSON.stringify(value), "my-module", "lang/en.json"),
      /lang\/en.json.*my-module/u,
    );
  }
});

test("the scene module bundles styles and preserves its translation and form resources", async (t) => {
  const parent = path.join(PROJECT_ROOT, ".test-tmp");
  await fs.mkdir(parent, { recursive: true });
  const outRoot = await fs.mkdtemp(path.join(parent, "scene-build-"));
  t.after(() => fs.rm(outRoot, { recursive: true, force: true }));
  const { manifest, constants } = await validateProjectIdentity();
  const resources = ["module.json", ...manifest.languages.map(({ path }) => path)];
  for (const template of Object.values(constants.default.TEMPLATE)) {
    assert.ok(template.startsWith(constants.MODULE_PATH + "/templates/"));
    resources.push(template.slice(constants.MODULE_PATH.length + 1));
  }
  const sources = new Map();
  for (const name of resources) {
    sources.set(name, await fs.readFile(path.join(PROJECT_ROOT, "src", name)));
  }
  await runBuild({ outRoot });
  const output = path.join(outRoot, manifest.id);
  for (const [file, original] of sources) {
    assert.deepEqual(await fs.readFile(path.join(output, file)), original, file);
    assert.deepEqual(await fs.readFile(path.join(PROJECT_ROOT, "src", file)), original, file);
  }
  const css = await fs.readFile(path.join(output, "styles/module.css"), "utf8");
  assert.ok(css.includes("#scene-transitions"));
  const language = JSON.parse(sources.get("lang/en.json").toString("utf8"));
  for (const [file, original] of sources) {
    if (!file.endsWith(".hbs")) continue;
    for (const [, key] of original.toString("utf8").matchAll(/\{\{localize "([^"]+)"\}\}/gu)) {
      const value = key.split(".").reduce((object, part) => object?.[part], language);
      assert.equal(typeof value, "string", key);
    }
  }
});
