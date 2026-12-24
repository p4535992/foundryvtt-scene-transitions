import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { extractPack } from "@foundryvtt/foundryvtt-cli";
import { runBuild } from "../build/build.js";
import { getModuleDirectory, PROJECT_ROOT, readManifest } from "../build/config.js";
import { getPackJobs, runPacks } from "../build/packs.js";

async function temporaryOutput(t) {
  const parent = path.join(PROJECT_ROOT, ".test-tmp");
  await fs.mkdir(parent, { recursive: true });
  const outRoot = await fs.mkdtemp(path.join(parent, "runtime-"));
  t.after(() => fs.rm(outRoot, { recursive: true, force: true }));
  return outRoot;
}

test("the built module registers its API and routes macros through socketlib", async (t) => {
  const outRoot = await temporaryOutput(t);
  await runBuild({ outRoot });
  const { id, relationships } = readManifest();
  assert.ok(relationships.requires.some((entry) => entry.id === "socketlib"));
  const hooks = new Map();
  const handlers = new Map();
  const entry = {};
  const socket = {
    register: (name, handler) => handlers.set(name, handler),
    executeForUsers: t.mock.fn(),
    executeForEveryone: t.mock.fn(),
    executeForOthers: t.mock.fn(),
  };
  const globals = {
    FormApplication: class {},
    Hooks: { once: (name, handler) => hooks.set(name, handler), on: () => {} },
    game: {
      user: { id: "gm" },
      modules: new Map([[id, entry]]),
      settings: { register: () => {}, registerMenu: () => {}, get: () => false },
    },
    socketlib: {
      registerModule(name) {
        assert.equal(name, id);
        return socket;
      },
    },
  };
  Object.assign(globalThis, globals);
  t.after(() => {
    for (const key of Object.keys(globals)) delete globalThis[key];
  });
  await import(pathToFileURL(path.join(getModuleDirectory(outRoot), "module.js")).href);
  await hooks.get("init")();
  hooks.get("setup")();
  assert.equal(entry.socket, socket);
  assert.deepEqual([...handlers.keys()].sort(), ["executeAction", "macro"]);

  await entry.api.macro({ sceneID: false, content: "Prologue" }, true);
  assert.deepEqual(socket.executeForEveryone.mock.calls[0].arguments, [
    "executeAction",
    { sceneID: false, content: "Prologue", fromSocket: true },
  ]);
  await entry.api.macro({ users: ["player"] }, true);
  assert.deepEqual(socket.executeForUsers.mock.calls[0].arguments[1], ["player", "gm"]);
  await entry.api.macro({ users: ["player", "gm"] }, false);
  assert.deepEqual(socket.executeForUsers.mock.calls[1].arguments[1], ["player"]);
  await entry.api.macro({ action: "end" }, false);
  assert.equal(socket.executeForOthers.mock.calls[0].arguments[1].action, "end");
});

test("the example macro survives a real Foundry CLI pack and unpack", async (t) => {
  const outRoot = await temporaryOutput(t);
  const pack = "scene-transitions-macros";
  const [job] = getPackJobs({ pack, outRoot });
  await runPacks({ pack, outRoot });
  const extracted = path.join(outRoot, "extracted");
  await extractPack(job.destination, extracted, { omitVolatile: true });
  const filename = "Scene_Transaction_Example_7I8gwJl55jMVH9Dz.json";
  const readMacro = async (directory) => JSON.parse(await fs.readFile(path.join(directory, filename), "utf8"));
  const macro = await readMacro(extracted);
  assert.deepEqual(macro, await readMacro(job.source));
  assert.equal(macro._key, "!macros!7I8gwJl55jMVH9Dz");
  assert.ok(macro.command.includes("game.modules.get('scene-transitions').api.macro("));
});
