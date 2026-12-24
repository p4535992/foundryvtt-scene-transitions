import { start } from "../core/transition-manager.js";

/** Play a supported journal page without activating a scene. */
export function slideForPage(page) {
  const slide = { sceneID: false, activateScene: false, content: "", bgImg: "" };
  if (page?.type === "text") {
    const doc = new DOMParser().parseFromString(page.text?.content ?? "", "text/html");
    for (const hidden of doc.querySelectorAll(".secret,script,style")) hidden.remove();
    const image = doc.querySelector("img");
    slide.bgImg = image?.getAttribute("src") ?? "";
    image?.remove();
    slide.content = doc.body.innerHTML;
  } else if (page?.type === "image" || page?.type === "video") {
    slide.bgImg = page.src;
    if (page.type === "video") {
      slide.bgLoop = page.video?.loop;
      slide.volume = page.video?.volume;
    }
  } else throw new Error(game.i18n.localize("scene-transitions.noPage"));
  return slide;
}

/** Start the selected journal page for the group. */
export async function playPage(page) {
  if (!page) return ui.notifications.warn(game.i18n.localize("scene-transitions.noPage"));
  await start(slideForPage(page));
}

/** Let the GM select a page when a journal contains multiple slides. */
export async function playJournal(journal) {
  const pages = journal.pages.contents.filter((p) => ["image", "text", "video"].includes(p.type));
  if (pages.length <= 1) return playPage(pages[0]);
  const select = document.createElement("select");
  select.name = "pageId";
  for (const page of pages) select.add(new Option(page.name, page.id));
  const id = await foundry.applications.api.DialogV2.prompt({
    window: { title: game.i18n.localize("scene-transitions.choosePage") },
    content: select.outerHTML,
    ok: { callback: (event, button) => button.form.elements.pageId.value },
    rejectClose: false,
  });
  if (id) await playPage(journal.pages.get(id));
}
