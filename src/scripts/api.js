import { start, control, end, executeAction } from "./core/transition-manager.js";
import {
  getTransition,
  setTransition,
  listPresets,
  getPreset,
  savePreset,
  deletePreset,
  exportTransition,
  importTransition,
} from "./core/library.js";
import { SceneTransition, getHistory, clearHistory } from "./core/transition-player.js";
import { slideForPage } from "./providers/journal.js";
import { moduleSocket } from "./socket/module-socket.js";

/**
 * @typedef {Partial<Omit<typeof import("./constants.js").default.DEFAULT_SETTING,"content"|"bgImg">> & {content?:string|string[],bgImg?:string|string[]}} SlideOptions
 * @typedef {SlideOptions & {sceneID?:string|false,users?:string[],audience?:"everyone"|"others"|"players"|"self",waitUntilFinished?:boolean}} PlaybackOptions
 */

/** Start a slide on the selected clients. Players always run locally.
 * @param {PlaybackOptions} options Slide settings and audience.
 */
async function play(options) {
  await start(options);
}

/** Use the saved configuration of a world scene.
 * @param {string} sceneId World scene ID or UUID.
 * @param {PlaybackOptions} [overrides] Per-play overrides.
 */
async function playScene(sceneId, overrides = {}) {
  const options = getTransition(sceneId);
  if (!options) throw new Error(game.i18n.localize("scene-transitions.tableSceneMissing"));
  await play({ ...options, ...overrides, sceneID: sceneId.replace(/^Scene\./, "") });
}

/** Present a supported journal page. A journal UUID selects its first supported page.
 * @param {string} uuid Journal entry or page UUID.
 * @param {PlaybackOptions} [options] Presentation settings.
 */
async function playJournal(uuid, options = {}) {
  const doc = await foundry.utils.fromUuid(uuid);
  const page = doc?.pages?.contents.find((p) => ["image", "video", "text"].includes(p.type)) ?? doc;
  if (!page?.visible) throw new Error(game.i18n.localize("scene-transitions.noPage"));
  await play({ ...options, ...slideForPage(page) });
}

/** Play a world or compendium table by UUID or world ID.
 * @param {string} uuid Table reference.
 * @param {PlaybackOptions} [options] Fallback slide and audience.
 */
async function playRollTable(uuid, options = {}) {
  await play({ ...options, rollTable: uuid });
}

/** Preview a transition on this client without activating a scene.
 * @param {PlaybackOptions} options Slide settings.
 */
async function preview(options) {
  await start(options, { preview: true });
}

/** Play an ordered list of slides or preset names. A zero duration waits for skip or end.
 * @param {Array<string|SlideOptions>} items Slides in display order.
 * @param {PlaybackOptions} [options] Shared audience and playback options.
 */
async function playPlaylist(items, options = {}) {
  if (!Array.isArray(items) || !items.length) throw new TypeError("Expected at least one slide.");
  await start(options, { items });
}

/** Play a world preset by ID or name.
 * @param {string} ref Preset name or ID.
 * @param {PlaybackOptions} [overrides] Per-play settings.
 */
async function playPreset(ref, overrides = {}) {
  await play({ ...getPreset(ref).options, ...overrides });
}

/** Test whether an overlay is active on this client. */
function isPlaying() {
  return Boolean(SceneTransition.activeTransition);
}
/** Pause the running slide and its media. */
async function pause() {
  await control("pause");
}
/** Resume the running slide. */
async function resume() {
  await control("resume");
}
/** End the current slide and advance to the next item if present. */
async function skip() {
  await control("skip");
}

/** Replay the previously resolved slide, if any, without rolling again. */
async function previous() {
  await control("previous");
}

/** Keep the original macro signature and recipient selection.
 * @param {PlaybackOptions & {fromSocket?:boolean,action?:"end"}} input Transition settings.
 * @param {boolean} [showMe] Include the requesting GM.
 */
async function macro(input, showMe = false) {
  if (input.fromSocket) return executeAction(input);
  if (!game.user.isGM && !showMe) return;
  const options = { ...input, audience: showMe ? "everyone" : "others" };
  if (input.users?.length && showMe) options.users = [...new Set([...input.users, game.user.id])];
  if (input.action === "end") return control("end", options);
  await start(options, { legacy: true });
}

export default {
  /** Start playback with explicit options. */
  play,
  /** Play a scene configuration. */
  playScene,
  /** Play a journal page or entry. */
  playJournal,
  /** Roll a table and present the result. */
  playRollTable,
  /** Play a world preset. */
  playPreset,
  /** Play an ordered sequence. */
  playPlaylist,
  /** Show an isolated local preview. */
  preview,
  /** Read a scene configuration. */
  getTransition,
  /** Update the scene configuration as GM. */
  setTransition,
  /** List reusable world slides. */
  listPresets,
  /** Create or update a preset. */
  savePreset,
  /** Remove a preset. */
  deletePreset,
  /** Serialize settings to JSON. */
  exportTransition,
  /** Parse settings from JSON. */
  importTransition,
  /** Read the last twenty local displays. */
  getHistory,
  /** Clear local playback history. */
  clearHistory,
  /** Check this client's playback. */
  isPlaying,
  /** Pause the current slide. */
  pause,
  /** Resume the current slide. */
  resume,
  /** Advance past one slide. */
  skip,
  /** Go back one slide. */
  previous,
  /** Terminate playback and the remaining sequence. */
  end,
  /** Dispatch a legacy macro. */
  macro,
  /** Use the native Foundry query service. */
  socket: moduleSocket,
  /** Execute a local playback command. */
  executeAction,
  /** Handle a legacy local action. */
  executeActionArr: executeAction,
  /** Handle a legacy local macro. */
  macroArr: executeAction,
};
