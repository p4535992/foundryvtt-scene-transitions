/** Apply one table result to the visual and audio fields of the current slide. */
// A scene result contributes presentation only. The destination, audience and trigger
// always belong to the original scene. Never roll another scene's table recursively.
export async function applyTable(options, sceneOptions) {
  const table = options.rollTable.startsWith("Compendium.")
    ? await foundry.utils.fromUuid(options.rollTable)
    : game.tables.get(options.rollTable.replace(/^RollTable\./, ""));
  if (!table?.visible || typeof table.roll !== "function")
    throw new Error(game.i18n.localize("scene-transitions.tableMissing"));
  const source = table.formula ? table : await table.normalize({ save: false });
  const {
    results: [result],
  } = await source.roll({ recursive: false });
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
      "effect",
      "typewriter",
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
