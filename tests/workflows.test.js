import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));
const check = parse(read(".github/workflows/check.yml"));
const release = parse(read(".github/workflows/release.yml"));

function commands(job) {
  return job.steps.map((step) => step.run?.trim()).filter(Boolean);
}

function checkOrder(job, expected) {
  const runs = commands(job);
  let index = -1;
  for (const command of expected) {
    index = runs.findIndex((run, i) => i > index && (run === command || run.startsWith(command + " -- ")));
    assert.notEqual(index, -1, "Missing or out-of-order command: " + command);
  }
}

test("project checks and release builds use the local toolchain and checks", () => {
  assert.match(pkg.packageManager, /^npm@\d+\.\d+\.\d+$/);
  for (const script of ["check", "test", "check:dist", "watch", "release:package", "verify:package"]) {
    assert.ok(pkg.scripts[script], "Missing npm script: " + script);
  }
  assert.ok(pkg.scripts.check.includes("npm test"));
  assert.ok(pkg.scripts.check.includes("npm run check:dist"));
  for (const job of [check.jobs.check, release.jobs.build]) {
    const setup = job.steps.find((step) => step.uses?.startsWith("actions/setup-node@"));
    assert.equal(setup?.with?.["node-version-file"], ".nvmrc");
    assert.ok(
      commands(job).some((run) => run.includes("packageManager")),
      "Use the pinned npm version",
    );
    checkOrder(job, ["npm ci", "npm run check"]);
  }
});

test("release verification precedes upload and publication uses the verified artifact", () => {
  const { build, publish } = release.jobs;
  checkOrder(build, ["npm run check", "npm run release:package", "npm run verify:package"]);
  const verify = build.steps.findIndex((step) => step.run?.startsWith("npm run verify:package"));
  const upload = build.steps.findIndex((step) => step.uses?.startsWith("actions/upload-artifact@"));
  assert.ok(upload > verify, "Verify the package before uploading it");
  assert.equal(build.permissions.contents, "read");
  assert.equal(publish.needs, "build");
  assert.equal(publish.permissions.contents, "write");
  const download = publish.steps.find((step) => step.uses?.startsWith("actions/download-artifact@"));
  assert.equal(download?.with?.["artifact-ids"], "${{ needs.build.outputs.artifact_id }}");
  assert.equal(download.with["digest-mismatch"], "error");
  assert.ok(!commands(publish).some((run) => /\bnpm (?:ci|install|run)\b/.test(run)));
});
