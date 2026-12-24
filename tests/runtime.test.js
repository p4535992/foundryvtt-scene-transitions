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
import { SceneTransition, scheduleSlideEnd } from "../src/scripts/core/transition-player.js";
import { SceneTransitionOptions } from "../src/scripts/core/transition-options.js";
import { expandText, startEffects } from "../src/scripts/effects/slide-effects.js";

test("resuming a slide keeps its completed entrance and continues the background motion", (t) => {
  const fade = { playState: "finished", pause: t.mock.fn(), play: t.mock.fn(), cancel: t.mock.fn() };
  const zoom = { playState: "running", pause: t.mock.fn(), play: t.mock.fn(), cancel: t.mock.fn() };
  const element = { animate: () => fade, querySelector: () => ({ animate: () => zoom }) };
  const effects = startEffects(element, { fadeIn: 100, delay: 5000, effect: "zoom" });
  effects.pause();
  effects.resume();
  assert.equal(fade.pause.mock.callCount(), 0);
  assert.equal(fade.play.mock.callCount(), 0);
  assert.equal(zoom.pause.mock.callCount(), 1);
  assert.equal(zoom.play.mock.callCount(), 1);
  effects.cancel();
  assert.equal(zoom.cancel.mock.callCount(), 1);
  assert.equal(fade.cancel.mock.callCount(), 1);
});

test("captions substitute only the two literal placeholders and respect the player's scene label", (t) => {
  globalThis.game = {
    user: { isGM: false, name: "<Player>" },
    scenes: new Map([["one", { name: "Secret", navName: "Docks" }]]),
  };
  globalThis.foundry = { utils: { escapeHTML: (s) => s.replaceAll("<", "&lt;").replaceAll(">", "&gt;") } };
  t.after(() => {
    delete globalThis.game;
    delete globalThis.foundry;
  });
  const text = "{{ user.name }} at {{scene.name}} {{user:name}} {{scene_name}}";
  assert.equal(expandText(text, "one"), "&lt;Player&gt; at Docks {{user:name}} {{scene_name}}");
});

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

test("a paused animation cannot keep a dismissed slide open or remove its replacement", async (t) => {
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
  slide.destroy(false, "finished");
  t.mock.timers.tick(149);
  assert.equal(remove.mock.callCount(), 0);
  slide.destroy(false, "ended");
  t.mock.timers.tick(1);
  assert.equal(await slide.finished, "ended");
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

test("the timer bar follows pauses, updated video duration and manual playback", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const video = new EventTarget();
  const finish = t.mock.fn();
  const meter = { animate: t.mock.fn(() => ({ pause: t.mock.fn(), cancel: t.mock.fn() })) };
  const clock = scheduleSlideEnd(video, 1200, finish, meter);
  const first = meter.animate.mock.calls[0];
  assert.equal(first.arguments[1].duration, 1200);
  clock.pause();
  assert.equal(first.result.pause.mock.callCount(), 1);
  video.duration = 0.6;
  video.dispatchEvent(new Event("loadedmetadata"));
  t.mock.timers.tick(1500);
  assert.equal(finish.mock.callCount(), 0);
  clock.resume();
  assert.equal(first.result.cancel.mock.callCount(), 1);
  assert.equal(meter.animate.mock.calls[1].arguments[1].duration, 600);
  t.mock.timers.tick(600);
  assert.equal(finish.mock.callCount(), 1);
  assert.equal(meter.animate.mock.calls[1].result.cancel.mock.callCount(), 1);
  scheduleSlideEnd(video, 0, finish, meter);
  assert.equal(meter.animate.mock.callCount(), 2);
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

test("the built module registers V14 queries and its public API", async (t) => {
  const outRoot = await temporaryOutput(t);
  await runBuild({ outRoot });
  const { id, relationships } = readManifest();
  assert.deepEqual(relationships.requires, []);
  assert.equal(readManifest().compatibility.minimum, "14");
  const hooks = new Map();
  const entry = {};
  const calls = [];
  const gm = { id: "gm", active: true, isGM: true };
  const player = { id: "player", active: true, isGM: false };
  const users = new Map([
    ["gm", gm],
    ["player", player],
  ]);
  users.filter = (fn) => Array.from(users.values()).filter(fn);
  for (const user of users.values()) {
    user.query = async (name, payload, options) => {
      calls.push({ target: user.id, name, payload, options });
      return name.endsWith(".wait") ? "finished" : true;
    };
  }
  let nextId = 0;
  let presets = [];
  const browse = t.mock.fn(async () => ({ files: ["ignore.txt", "chosen.WEBP?version=1"] }));
  const sheet = { TABS: { sheet: { tabs: [{ id: "basics" }] } }, PARTS: { basics: {}, footer: {} } };
  const globals = {
    CONFIG: { queries: {}, RegionBehavior: { dataModels: {}, typeIcons: {}, typeLabels: {}, typeHints: {} } },
    Handlebars: { registerHelper: t.mock.fn() },
    foundry: {
      documents: {
        User: {
          queryMany: t.mock.fn(async (targets, ...args) => {
            const responses = await Promise.allSettled(targets.map((user) => user.query(...args)));
            return new Map(targets.map((user, index) => [user, responses[index]]));
          }),
        },
      },
      data: { fields: {}, regionBehaviors: { RegionBehaviorType: class {} } },
      applications: {
        sheets: { SceneConfig: sheet },
        api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (base) => base },
        apps: { FilePicker: { implementation: { browse } } },
      },
      utils: { randomID: () => String(++nextId), escapeHTML: (s) => s.replaceAll("<", "&lt;") },
    },
    ui: { notifications: { warn: t.mock.fn() } },
    Hooks: {
      call: t.mock.fn(() => true),
      callAll: t.mock.fn(),
      once: (name, handler) => hooks.set(name, handler),
      on: (name, handler) => hooks.set(name, handler),
    },
    game: {
      user: gm,
      users,
      ready: true,
      release: { generation: 14 },
      i18n: { localize: (key) => key, format: (key) => key },
      modules: new Map([[id, entry]]),
      settings: {
        register: () => {},
        registerMenu: () => {},
        get: (_module, key) => (key === "presets" ? presets : false),
        set: async (_module, key, data) => {
          if (key === "presets") presets = data;
        },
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
  const api = entry.api;
  const queries = globals.CONFIG.queries;
  assert.equal(api.socket.active, true);
  assert.deepEqual(Object.keys(queries).sort(), [id + ".executeAction", id + ".wait"]);
  assert.deepEqual(Object.keys(sheet.PARTS), ["basics", id, "footer"]);
  assert.equal(sheet.TABS.sheet.tabs.at(-1).id, id);
  assert.ok(globals.CONFIG.RegionBehavior.dataModels[id + ".play"]);
  await api.macro({ sceneID: false, content: "Prologue" }, true);
  assert.deepEqual(
    calls.map((c) => c.target),
    ["gm", "player"],
  );
  assert.equal(calls[0].name, "scene-transitions.executeAction");
  assert.equal(globals.foundry.documents.User.queryMany.mock.callCount(), 1);
  assert.equal(calls[0].payload.content, "Prologue");
  assert.equal(calls[0].options.timeout, 10000);
  await api.macro({ users: ["player"] }, true);
  assert.deepEqual(
    calls.slice(-2).map((c) => c.target),
    ["player", "gm"],
  );
  await api.macro({ users: ["player", "gm"] }, false);
  assert.equal(calls.at(-1).target, "player");
  await api.macro({ action: "end" }, false);
  assert.equal(calls.at(-1).payload.action, "end");
  const options = Object.freeze({
    users: Object.freeze(["player"]),
    content: ["North", "South"],
    bgImg: ["a.webp", "b.webp"],
  });
  await api.macro(options, true);
  await api.macro(options, true);
  assert.equal(calls.length, 10);
  for (const { payload } of calls.slice(-4)) {
    assert.ok(options.content.includes(payload.content));
    assert.ok(options.bgImg.includes(payload.bgImg));
  }
  await api.end();
  assert.equal(calls.at(-1).payload.action, "end");
  await api.previous();
  assert.ok(calls.slice(-2).every(({ payload }) => payload.action === "previous"));
  await t.test("the native audience supports waiting for players and excludes the GM", async (t) => {
    const query = player.query;
    const send = t.mock.method(player, "query");
    send.mock.mockImplementationOnce(async (...args) => {
      await query(...args);
      return "playing";
    }, 1);
    await api.play({ audience: "players", waitUntilFinished: true, content: "Hello" });
    assert.deepEqual(
      calls.slice(-3).map((c) => [c.target, c.name]),
      [
        ["player", id + ".executeAction"],
        ["player", id + ".wait"],
        ["player", id + ".wait"],
      ],
    );
    assert.equal(calls.at(-1).payload.playbackId, calls.at(-3).payload.playbackId);
    await assert.rejects(api.play({ volume: 2 }), /volume/);
    const before = calls.length;
    globals.Hooks.call.mock.mockImplementationOnce(() => false);
    await api.play({ content: "Veto" });
    assert.equal(calls.length, before);
  });
  await t.test("world presets can be composed, exported, validated and removed", async () => {
    const preset = await api.savePreset("Travel", { content: "The river", delay: 42 });
    await api.playPlaylist(["Travel", { content: "The road" }], { audience: "players" });
    assert.deepEqual(
      calls.at(-1).payload.slides.map((s) => s.content),
      ["The river", "The road"],
    );
    assert.equal(api.importTransition(api.exportTransition({ delay: 80 })).delay, 80);
    assert.throws(() => api.importTransition('{"action":"end"}'), /action/);
    await api.deletePreset(preset);
    assert.equal(api.listPresets().length, 0);
  });

  await t.test("the sender makes one shared choice and falls back to the fixed background", async () => {
    const slide = Object.freeze({ randomText: "  \n  <North>\r\n ", bgFolder: "worlds/demo", bgImg: "fallback.png" });
    await entry.api.macro(slide, true);
    assert.deepEqual(browse.mock.calls[0].arguments, ["data", "worlds/demo"]);
    assert.equal(calls.at(-1).payload.content, "&lt;North>");
    assert.equal(calls.at(-1).payload.bgImg, "chosen.WEBP?version=1");
    browse.mock.mockImplementationOnce(async () => ({ files: ["invalid.mp3"] }));
    await entry.api.macro(slide, true);
    assert.equal(calls.at(-1).payload.bgImg, "fallback.png");
    assert.equal(globals.ui.notifications.warn.mock.callCount(), 1);
  });

  await t.test("a slow folder result cannot overwrite a more recent slide", async () => {
    const folder = Promise.withResolvers();
    browse.mock.mockImplementationOnce(() => folder.promise);
    const first = entry.api.macro({ bgFolder: "old" }, true);
    await entry.api.macro({ content: "Latest" }, true);
    folder.resolve({ files: ["old.webp"] });
    await first;
    assert.equal(calls.at(-1).payload.content, "Latest");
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
    const before = calls.length;
    const activate = (operation = {}, user = "gm") =>
      hooks.get("updateScene")(scene, { active: true }, operation, user);
    await activate();
    await hooks.get("canvasInit")({ scene });
    await hooks.get("updateScene")(scene, { name: "Renamed" }, {}, "gm");
    assert.equal(roll.mock.callCount(), 1);
    assert.deepEqual(roll.mock.calls[0].arguments, [{ recursive: false }]);
    const payload = calls.at(-1).payload;
    assert.equal(payload.content, "&lt;Cliff>");
    assert.equal(payload.bgImg, "cliff.webp");
    assert.equal(payload.activateScene, false);
    assert.equal(payload.rollTable, undefined);
    await activate({ sceneTransitionsPlayed: true });
    await activate({}, "otherGM");
    await hooks.get("canvasInit")({ scene });
    assert.equal(calls.length, before + 2);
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
    const payload = calls.at(-1).payload;
    assert.deepEqual([payload.content, payload.bgImg, payload.audio], ["Linked slide", "linked.webp", "voice.wav"]);
    assert.equal(payload.activateScene, false);
    assert.equal(payload.gmHide, false);
    assert.equal(payload.rollTable, undefined);
    await entry.api.macro({ rollTable: "missing", content: "Fallback" }, true);
    assert.equal(calls.at(-1).payload.content, "Fallback");
  });

  await t.test("each play uses the native roll even when it repeats and other entries are available", async () => {
    const first = Object.freeze({ id: "A", name: "North", range: [1, 3], drawn: false });
    const second = Object.freeze({ id: "B", name: "South", range: [4, 4], drawn: false });
    const table = {
      visible: true,
      formula: "1d4",
      results: [first, second],
      roll: t.mock.fn(async () => ({ results: [first] })),
    };
    globals.game.tables.set("tips", table);
    const values = [];
    for (let i = 0; i < 3; i++) {
      await api.playRollTable("RollTable.tips");
      values.push(calls.at(-1).payload.content);
    }
    assert.deepEqual(values, ["North", "North", "North"]);
    assert.equal(table.roll.mock.callCount(), 3);
    table.roll.mock.mockImplementationOnce(async () => ({ results: [second, first] }));
    await api.playRollTable("tips");
    assert.equal(calls.at(-1).payload.content, "South");
    assert.equal(table.roll.mock.callCount(), 4);
  });

  await t.test("a preset applied to a scene preserves existing flags and validates overrides", async () => {
    let saved = { options: { content: "Original", activateScene: false } };
    globals.game.scenes.set("draft", {
      visible: true,
      getFlag: () => saved,
      setFlag: async (_id, _key, data) => {
        saved = data;
      },
    });
    const source = api.getTransition("Scene.draft");
    source.content = "Unrelated";
    await api.setTransition("draft", { typewriter: true, delay: 0 });
    assert.equal(saved.options.content, "Original");
    assert.equal(saved.options.activateScene, false);
    assert.equal(saved.options.typewriter, true);
    await assert.rejects(api.setTransition("draft", { effect: "unknown" }), /effect/);
  });

  await t.test("players cannot send shared HTML or request scene activation", async () => {
    const before = calls.length;
    const readSettings = t.mock.method(globals.game.settings, "get");
    await assert.rejects(
      queries[id + ".executeAction"]({ content: "Ignored", sender: "gm" }, { user: { id: "player", isGM: true } }),
      /active GM/,
    );
    assert.equal(readSettings.mock.callCount(), 0);
    globals.game.user = globals.game.users.get("player");
    hooks.get("renderSceneDirectory")({}, {});
    await api.previous();
    await entry.api.macro({ sceneID: "A", activateScene: true, content: "Ignored" });
    assert.equal(calls.length, before);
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
