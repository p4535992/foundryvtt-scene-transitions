import CONSTANTS, { MODULE_ID } from "../constants.js";
import { SceneTransitionOptions, sceneOptions, worldDefaults } from "./transition-options.js";

const key = CONSTANTS.SETTING.PRESETS;
const fields = CONSTANTS.DEFAULT_SETTING;

/** @typedef {typeof CONSTANTS.DEFAULT_SETTING} SavedTransition */
/** @typedef {{id:string,name:string,options:SavedTransition}} TransitionPreset */

/** Throw before dispatching or saving malformed transition settings. */
export function validateOptions(input, { playback = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Expected transition settings.");
  for (const [name, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (
      playback &&
      ["bgImg", "content", "users"].includes(name) &&
      Array.isArray(value) &&
      value.every((item) => typeof item === "string")
    )
      continue;
    if (playback && name === "audience" && ["everyone", "players", "others", "self"].includes(value)) continue;
    if (playback && name === "waitUntilFinished" && typeof value === "boolean") continue;
    if (playback && name === "sceneID" && (typeof value === "string" || value === false)) continue;
    if (!Object.hasOwn(fields, name) || typeof value !== typeof fields[name])
      throw new TypeError("Invalid option: " + name);
    if (
      typeof value === "number" &&
      (!Number.isFinite(value) ||
        value < 0 ||
        (["volume", "bgOpacity"].includes(name) && value > 1) ||
        (name === "fontSize" && value < 1))
    )
      throw new RangeError("Invalid value for " + name);
    if (name === "effect" && !["none", "zoom", "pan", "blur"].includes(value)) throw new TypeError("Unknown effect.");
  }
  return input;
}

/** Resolve a world scene by ID or UUID. */
export function findScene(id) {
  const scene = game.scenes.get(id.replace(/^Scene\./, ""));
  if (!scene?.visible) throw new Error("Scene unavailable: " + id);
  return scene;
}

/** Get a detached copy of a scene's transition, or null if unconfigured.
 * @param {string} id World scene ID or UUID.
 * @returns {SavedTransition|null} A standalone settings copy.
 */
export function getTransition(id) {
  const options = sceneOptions(findScene(id));
  return options ? { ...options } : null;
}

function requireGM() {
  if (!game.user.isGM) throw new Error("Only a GM can change transitions.");
}

/** Merge editable settings into a scene, preserving its other options.
 * @param {string} id Scene ID or UUID.
 * @param {Partial<typeof CONSTANTS.DEFAULT_SETTING>} input Changes to save.
 * @returns {Promise<SavedTransition>} Updated scene configuration.
 */
export async function setTransition(id, input) {
  requireGM();
  const scene = findScene(id);
  const options = { ...new SceneTransitionOptions(validateOptions(input), sceneOptions(scene) ?? worldDefaults()) };
  await scene.setFlag(MODULE_ID, "transition", { options });
  return options;
}

/** Return copies so callers never mutate the world setting by reference.
 * @returns {TransitionPreset[]} All world presets.
 */
export function listPresets() {
  return (game.settings.get(MODULE_ID, key) || []).map((row) => ({ ...row, options: { ...row.options } }));
}

/** Look up a single reusable slide by ID or unique name. */
export function getPreset(ref) {
  const item = listPresets().find((p) => p.id === ref || p.name === ref);
  if (!item) throw new Error("Unknown transition preset: " + ref);
  return item;
}

/** Save a single named slide. Sequences refer to presets and cannot contain other sequences.
 * @param {string} name Preset name.
 * @param {Partial<typeof CONSTANTS.DEFAULT_SETTING>} input Slide options.
 * @returns {Promise<string>} Stable preset ID.
 */
export async function savePreset(name, input) {
  requireGM();
  name = name.trim();
  if (!name) throw new TypeError(game.i18n.localize("scene-transitions.presetName"));
  const rows = listPresets();
  const previous = rows.find((p) => p.name === name);
  const row = {
    id: previous?.id ?? foundry.utils.randomID(),
    name,
    options: { ...new SceneTransitionOptions(validateOptions(input), worldDefaults()), playlist: "" },
  };
  await game.settings.set(MODULE_ID, key, [...rows.filter((p) => p.id !== row.id), row]);
  return row.id;
}

/** Remove one global preset without changing any scene document.
 * @param {string} ref Preset name or ID.
 */
export async function deletePreset(ref) {
  requireGM();
  const { id } = getPreset(ref);
  await game.settings.set(
    MODULE_ID,
    key,
    listPresets().filter((p) => p.id !== id),
  );
}

/** Export a portable settings object as JSON.
 * @param {Partial<typeof CONSTANTS.DEFAULT_SETTING>} input Settings to serialize.
 */
export function exportTransition(input) {
  return JSON.stringify({ ...new SceneTransitionOptions(validateOptions(input)) }, null, 2);
}

/** Parse settings without saving or executing any command.
 * @param {string} json Settings JSON.
 * @returns {SavedTransition} Validated settings draft.
 */
export function importTransition(json) {
  const data = validateOptions(JSON.parse(json));
  if (data.content) {
    const template = document.createElement("template");
    template.innerHTML = data.content;
    for (const element of template.content.querySelectorAll("*")) {
      if (
        ![
          "P",
          "DIV",
          "SPAN",
          "B",
          "STRONG",
          "I",
          "EM",
          "U",
          "S",
          "BR",
          "SMALL",
          "SUB",
          "SUP",
          "H1",
          "H2",
          "H3",
          "H4",
          "H5",
          "H6",
          "HR",
          "BLOCKQUOTE",
          "UL",
          "OL",
          "LI",
          "PRE",
          "CODE",
        ].includes(element.tagName)
      )
        element.remove();
      else for (const attr of [...element.attributes]) element.removeAttribute(attr.name);
    }
    data.content = template.innerHTML;
  }
  return { ...new SceneTransitionOptions(data) };
}
