import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { extractPack } from "@foundryvtt/foundryvtt-cli";
import { runBuild } from "../build/build.js";
import { getModuleDirectory, PROJECT_ROOT, readManifest } from "../build/config.js";
import { getPackJobs, runPacks } from "../build/packs.js";
import CONSTANTS from "../src/scripts/constants.js";
import { SceneTransition, scheduleSlideEnd } from "../src/scripts/scene-transition.js";
import { SceneTransitionOptions } from "../src/scripts/scene-transition-options.js";

test("scene settings preserve zero, false and empty media without changing world defaults", () => {
  const defaults = Object.freeze({ bgImg: "a.webp", audio: "a.wav", activateScene: true, bgOpacity: 0.5 });
  const options = new SceneTransitionOptions(
    { bgImg: "", audio: "", activateScene: false, delay: "0", volume: 0, bgOpacity: 0, fadeOut: 0 },
    defaults,
  );
  assert.equal(options.bgImg, "");
  assert.equal(options.audio, "");
  assert.equal(options.activateScene, false);
  assert.deepEqual([options.delay, options.volume, options.bgOpacity, options.fadeOut], [0, 0, 0, 0]);
  assert.equal(new SceneTransitionOptions({}, defaults).bgImg, "a.webp");
  assert.equal(CONSTANTS.DEFAULT_SETTING.bgImg, "");
});

test("transparent backgrounds and legacy values are normalized without saving runtime fields", () => {
  const slide = new SceneTransitionOptions({
    bgColor: "transparent",
    fontSize: "30px",
    bgOpacity: 2,
    volume: -1,
    sceneID: "previous",
    fromSocket: true,
    users: ["player"],
    action: "end",
  });
  assert.equal(slide.transparent, true);
  assert.equal(slide.fontSize, 30);
  assert.deepEqual([slide.bgOpacity, slide.volume], [1, 0]);
  assert.deepEqual(Object.keys(slide), Object.keys(CONSTANTS.DEFAULT_SETTING));
  assert.equal(new SceneTransitionOptions().transparent, false);
});

test("a paused animation cannot keep a dismissed slide open or remove its replacement", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.game = { settings: { get: () => ({}) } };
  t.after(() => {
    SceneTransition.activeTransition = null;
    delete globalThis.game;
  });
  const slide = new SceneTransition({ fadeOut: 150 });
  const remove = t.mock.fn();
  const animation = { cancel: t.mock.fn(), finished: new Promise(() => {}) };
  slide.element = { animate: () => animation, remove, querySelector: () => null };
  SceneTransition.activeTransition = slide;
  slide.destroy();
  t.mock.timers.tick(149);
  assert.equal(remove.mock.callCount(), 0);
  t.mock.timers.tick(1);
  assert.equal(remove.mock.callCount(), 1);
  assert.equal(SceneTransition.activeTransition, null);

  const next = new SceneTransition({ fadeOut: 5000 });
  next.element = { animate: () => animation, remove, querySelector: () => null };
  SceneTransition.activeTransition = next;
  next.destroy();
  next.destroy(true);
  const replacement = new SceneTransition({});
  SceneTransition.activeTransition = replacement;
  t.mock.timers.tick(5000);
  assert.equal(remove.mock.callCount(), 2);
  assert.equal(SceneTransition.activeTransition, replacement);
});

test("video metadata updates the preview and playback clock and a cancelled preview stays stopped", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const video = new EventTarget();
  video.readyState = 0;
  const finish = t.mock.fn();
  const cancel = scheduleSlideEnd(video, 1000, finish);
  cancel();
  video.duration = 0.2;
  video.dispatchEvent(new Event("loadedmetadata"));
  t.mock.timers.tick(1000);
  assert.equal(finish.mock.callCount(), 0);
  video.duration = NaN;
  scheduleSlideEnd(video, 1000, finish);
  video.duration = 0.25;
  video.dispatchEvent(new Event("loadedmetadata"));
  t.mock.timers.tick(250);
  assert.equal(finish.mock.callCount(), 1);
  scheduleSlideEnd(video, 0, finish);
  t.mock.timers.tick(2000);
  assert.equal(finish.mock.callCount(), 1);
});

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
  const browse = t.mock.fn(async () => ({ files: ["ignore.txt", "chosen.WEBP?version=1"] }));
  const sheet = { TABS: { sheet: { tabs: [{ id: "basics" }] } }, PARTS: { basics: {}, footer: {} } };
  const globals = {
    Handlebars: { registerHelper: t.mock.fn() },
    foundry: {
      applications: {
        sheets: { SceneConfig: sheet },
        api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (base) => base },
        apps: { FilePicker: { implementation: { browse } } },
      },
      utils: { escapeHTML: (s) => s.replaceAll("<", "&lt;") },
    },
    ui: { notifications: { warn: t.mock.fn() } },
    Hooks: { once: (name, handler) => hooks.set(name, handler), on: (name, handler) => hooks.set(name, handler) },
    game: {
      user: { id: "gm", isGM: true },
      users: new Map([["player", { id: "player", isGM: false }]]),
      release: { generation: 14 },
      i18n: { localize: (key) => key, format: (key) => key },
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
  assert.deepEqual(Object.keys(sheet.PARTS), ["basics", id, "footer"]);
  assert.equal(sheet.TABS.sheet.tabs.at(-1).id, id);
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
  const options = Object.freeze({
    users: Object.freeze(["player"]),
    content: ["North", "South"],
    bgImg: ["a.webp", "b.webp"],
  });
  await entry.api.macro(options, true);
  await entry.api.macro(options, true);
  assert.equal(socket.executeForUsers.mock.callCount(), 4);
  for (const call of socket.executeForUsers.mock.calls.slice(-2)) {
    const [, recipients, message] = call.arguments;
    assert.deepEqual(recipients, ["player", "gm"]);
    assert.ok(options.content.includes(message.content));
    assert.ok(options.bgImg.includes(message.bgImg));
  }
  await entry.api.end();
  assert.equal(socket.executeForEveryone.mock.calls.at(-1).arguments[1].action, "end");

  await t.test("the sender makes one shared choice and falls back to the fixed background", async () => {
    const slide = Object.freeze({ randomText: "  \n  <North>\r\n ", bgFolder: "worlds/demo", bgImg: "fallback.png" });
    await entry.api.macro(slide, true);
    assert.deepEqual(browse.mock.calls[0].arguments, ["data", "worlds/demo"]);
    assert.deepEqual(socket.executeForEveryone.mock.calls.at(-1).arguments[1], {
      content: "&lt;North>",
      bgImg: "chosen.WEBP?version=1",
      fromSocket: true,
    });
    browse.mock.mockImplementationOnce(async () => ({ files: ["invalid.mp3"] }));
    await entry.api.macro(slide, true);
    assert.equal(socket.executeForEveryone.mock.calls.at(-1).arguments[1].bgImg, "fallback.png");
    assert.equal(globals.ui.notifications.warn.mock.callCount(), 1);
  });

  await t.test("a slow folder result cannot overwrite a more recent slide", async () => {
    const folder = Promise.withResolvers();
    browse.mock.mockImplementationOnce(() => folder.promise);
    const first = entry.api.macro({ bgFolder: "old" }, true);
    await entry.api.macro({ content: "Latest" }, true);
    folder.resolve({ files: ["old.webp"] });
    await first;
    assert.equal(socket.executeForEveryone.mock.calls.at(-1).arguments[1].content, "Latest");
  });

  await t.test("only the latest scene activates even if the GM hides or skips playback", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const sceneA = { id: "A", activate: t.mock.fn(async () => {}) };
    const sceneB = { id: "B", activate: t.mock.fn(async () => {}) };
    globals.game.scenes = new Map([
      ["A", sceneA],
      ["B", sceneB],
    ]);
    globals.game.scenes.preload = t.mock.fn(async () => {});
    await entry.api.macro({ sceneID: "A", activateScene: true, fadeIn: 800 }, true);
    await entry.api.macro({ sceneID: "B", activateScene: true, fadeIn: 200, gmHide: true }, true);
    await entry.api.end();
    t.mock.timers.tick(1000);
    assert.equal(sceneA.activate.mock.callCount(), 0);
    assert.equal(sceneB.activate.mock.callCount(), 1);
    assert.deepEqual(globals.game.scenes.preload.mock.calls[1].arguments, ["B", { broadcast: true }]);
    await entry.api.macro({ sceneID: "A", activateScene: false }, true);
    t.mock.timers.tick(1000);
    assert.equal(sceneA.activate.mock.callCount(), 0);
  });

  await t.test("a group activation rolls once, skips redraws and allows a later visit", async () => {
    const roll = t.mock.fn(async () => ({ results: [{ name: "<Cliff>", img: "cliff.webp" }] }));
    const table = { visible: true, formula: "1d2", roll };
    globals.game.tables = new Map([["lore", table]]);
    globals.game.ready = true;
    const options = { rollTable: "lore", randomText: "Fallback", bgFolder: "default", activateScene: true };
    const scene = { id: "C", getFlag: () => ({ options }) };
    const before = socket.executeForEveryone.mock.callCount();
    const activate = (operation = {}, user = "gm") =>
      hooks.get("updateScene")(scene, { active: true }, operation, user);
    await activate();
    await hooks.get("canvasInit")({ scene });
    await hooks.get("updateScene")(scene, { name: "Renamed" }, {}, "gm");
    assert.equal(roll.mock.callCount(), 1);
    assert.deepEqual(roll.mock.calls[0].arguments, [{ recursive: false }]);
    const payload = socket.executeForEveryone.mock.calls.at(-1).arguments[1];
    assert.equal(payload.content, "&lt;Cliff>");
    assert.equal(payload.bgImg, "cliff.webp");
    assert.equal(payload.activateScene, false);
    assert.equal(payload.rollTable, undefined);
    await activate({ sceneTransitionsPlayed: true });
    await activate({}, "otherGM");
    await hooks.get("canvasInit")({ scene });
    assert.equal(socket.executeForEveryone.mock.callCount(), before + 1);
    await hooks.get("canvasInit")({ scene: { id: "blank", getFlag: () => null } });
    await activate();
    assert.equal(roll.mock.callCount(), 2);
    options.autoPlay = false;
    await activate();
    assert.equal(roll.mock.callCount(), 2);
  });

  await t.test("a linked scene supplies its slide without changing recipients or rolling recursively", async () => {
    const table = globals.game.tables.get("lore");
    table.roll.mock.mockImplementationOnce(async () => ({ results: [{ documentUuid: "Scene.source" }] }));
    globals.game.scenes.set("source", {
      visible: true,
      getFlag: () => ({
        options: {
          content: "Linked slide",
          bgImg: "linked.webp",
          audio: "voice.wav",
          rollTable: "lore",
          gmHide: true,
          activateScene: true,
        },
      }),
    });
    await entry.api.macro({ rollTable: "lore", activateScene: false, gmHide: false }, true);
    const payload = socket.executeForEveryone.mock.calls.at(-1).arguments[1];
    assert.deepEqual([payload.content, payload.bgImg, payload.audio], ["Linked slide", "linked.webp", "voice.wav"]);
    assert.equal(payload.activateScene, false);
    assert.equal(payload.gmHide, false);
    assert.equal(payload.rollTable, undefined);
    await entry.api.macro({ rollTable: "missing", content: "Fallback" }, true);
    assert.equal(socket.executeForEveryone.mock.calls.at(-1).arguments[1].content, "Fallback");
  });

  await t.test("players cannot send shared HTML or request scene activation", async () => {
    const before = socket.executeForOthers.mock.callCount();
    const readSettings = t.mock.method(globals.game.settings, "get");
    await handlers.get("executeAction").call({ socketdata: { userId: "player" } }, { content: "Ignored" });
    assert.equal(readSettings.mock.callCount(), 0);
    globals.game.user = globals.game.users.get("player");
    await entry.api.macro({ sceneID: "A", activateScene: true, content: "Ignored" });
    assert.equal(socket.executeForOthers.mock.callCount(), before);
    assert.equal(globals.game.scenes.preload.mock.callCount(), 2);
  });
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
