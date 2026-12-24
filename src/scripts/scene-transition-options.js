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

/** A missing flag means this scene has no transition, even if the world has defaults. */
export function sceneOptions(scene) {
  const flag = scene?.getFlag(CONSTANTS.MODULE.ID, "transition");
  return flag ? new SceneTransitionOptions(flag.options ?? flag, worldDefaults()) : null;
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)] ?? "";
}

// A scene result contributes presentation only. The destination, audience and trigger
// always belong to the original scene. Never roll another scene's table recursively.
async function applyTable(options) {
  const table = game.tables.get(options.rollTable);
  if (!table?.visible) throw new Error(game.i18n.localize("scene-transitions.tableMissing"));
  const source = table.formula ? table : await table.normalize({ save: false });
  const { results } = await source.roll({ recursive: false });
  const result = results[0];
  if (!result) throw new Error(game.i18n.localize("scene-transitions.tableEmpty"));
  const sceneId = /^Scene\.([^.]+)$/.exec(result.documentUuid)?.[1];
  if (sceneId) {
    const scene = game.scenes.get(sceneId);
    const slide = scene?.visible && sceneOptions(scene);
    if (!slide) throw new Error(game.i18n.localize("scene-transitions.tableSceneMissing"));
    for (const key of [
      "content",
      "randomText",
      "fontColor",
      "fontSize",
      "bgImg",
      "bgFolder",
      "bgColor",
      "transparent",
      "bgOpacity",
      "bgPos",
      "bgSize",
      "bgLoop",
      "bgMuted",
      "audio",
      "volume",
      "audioLoop",
      "fadeIn",
      "delay",
      "fadeOut",
    ]) {
      options[key] = slide[key];
    }
    return;
  }
  // A table author can differ from the GM who broadcasts the slide. Treat
  // descriptions as captions and omit private blocks from the shared text.
  let text = result.name?.trim();
  if (!text && result.description) {
    const template = document.createElement("template");
    template.innerHTML = result.description;
    for (const hidden of template.content.querySelectorAll(".secret,script,style")) hidden.remove();
    text = template.content.textContent.trim();
  }
  if (!text && !result.img) throw new Error(game.i18n.localize("scene-transitions.tableEmpty"));
  if (text) {
    options.content = foundry.utils.escapeHTML(text);
    delete options.randomText;
  }
  if (result.img) {
    options.bgImg = result.img;
    delete options.bgFolder;
  }
}

/** Resolve random choices once on the sender so every viewer sees the same slide. */
export async function resolveChoices(input) {
  const options = { ...input };
  if (options.rollTable) {
    try {
      await applyTable(options);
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
      const picker = foundry.applications.apps.FilePicker.implementation;
      const { files } = await picker.browse("data", options.bgFolder);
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
