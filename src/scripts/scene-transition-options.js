import CONSTANTS from "./constants.js";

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

function pick(items) {
  return items[Math.floor(Math.random() * items.length)] ?? "";
}

/** Resolve random choices once on the sender so every viewer sees the same slide. */
export async function resolveChoices(input) {
  const options = { ...input };
  if (Array.isArray(input.content)) options.content = pick(input.content);
  if (Array.isArray(input.bgImg)) options.bgImg = pick(input.bgImg);
  if (input.randomText) {
    const lines = input.randomText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length) options.content = foundry.utils.escapeHTML(pick(lines));
    delete options.randomText;
  }
  if (input.bgFolder) {
    try {
      const picker = foundry.applications.apps.FilePicker.implementation;
      const { files } = await picker.browse("data", input.bgFolder);
      const images = files.filter((path) => /\.(avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(path));
      if (!images.length) throw new Error(game.i18n.localize("scene-transitions.noImages"));
      options.bgImg = pick(images);
    } catch (error) {
      ui.notifications.warn(game.i18n.format("scene-transitions.folderError", { reason: error.message }));
    }
    delete options.bgFolder;
  }
  return options;
}
