import CONSTANTS from "../constants.js";
import { applyTable } from "../providers/rolltable.js";
import { pickBackground } from "../providers/folder.js";

/** Only authored fields belong in scene flags. Never merge into a setting or another scene. */
export class SceneTransitionOptions {
  constructor(input = {}, defaults = {}) {
    for (const [key, fallback] of Object.entries(CONSTANTS.DEFAULT_SETTING)) {
      const value = input[key] ?? defaults[key] ?? fallback;
      if (typeof fallback === "boolean") {
        this[key] = value === true || value === "true" || value === 1;
      } else if (typeof fallback === "number") {
        const number = Number.parseFloat(value);
        const limit = key === "volume" || key === "bgOpacity" ? 1 : Infinity;
        this[key] = Number.isFinite(number) ? Math.min(limit, Math.max(0, number)) : fallback;
      } else this[key] = String(value);
    }
    if (this.bgColor === "transparent") {
      this.transparent = true;
      this.bgColor = CONSTANTS.DEFAULT_SETTING.bgColor;
    }
  }
}

/** Read the world options without giving form controls a reference to the stored values. */
export function worldDefaults() {
  return new SceneTransitionOptions(game.settings.get(CONSTANTS.MODULE.ID, CONSTANTS.SETTING.DEFAULT_OPTIONS) || {});
}

/** A missing flag means this scene has no transition, even if the world has defaults. */
export function sceneOptions(scene) {
  const flag = scene?.getFlag(CONSTANTS.MODULE.ID, "transition");
  return flag ? new SceneTransitionOptions(flag.options ?? flag, worldDefaults()) : null;
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)] ?? "";
}

/** Resolve random choices once on the sender so every viewer sees the same slide. */
export async function resolveChoices(input) {
  const options = { ...input };
  if (options.rollTable) {
    try {
      await applyTable(options, sceneOptions);
    } catch (error) {
      if (game.user.isGM)
        ui.notifications.warn(game.i18n.format("scene-transitions.tableError", { reason: error.message }));
    }
    delete options.rollTable;
  }
  if (Array.isArray(options.content)) options.content = pick(options.content);
  if (Array.isArray(options.bgImg)) options.bgImg = pick(options.bgImg);
  if (options.randomText) {
    const lines = options.randomText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length) options.content = foundry.utils.escapeHTML(pick(lines));
    delete options.randomText;
  }
  if (options.bgFolder) {
    try {
      options.bgImg = await pickBackground(options.bgFolder);
    } catch (error) {
      ui.notifications.warn(game.i18n.format("scene-transitions.folderError", { reason: error.message }));
    }
    delete options.bgFolder;
  }
  return options;
}
