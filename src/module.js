import "./styles/module.scss";
import API from "./scripts/api.js";
import CONSTANTS, { MODULE_ID } from "./scripts/constants.js";
import TransitionForm from "./scripts/forms/edit-transition-form.js";
import { registerSettings } from "./scripts/settings.js";
import { registerSocket } from "./scripts/socket.js";
import { SceneTransition } from "./scripts/scene-transition.js";
import { SceneTransitionOptions, worldDefaults } from "./scripts/scene-transition-options.js";
import { playJournal, playPage } from "./scripts/utils.js";

Hooks.once("socketlib.ready", () => registerSocket(API.executeAction));
Hooks.once("init", () => {
  registerSettings();
  registerSocket(API.executeAction);
});
Hooks.once("setup", () => {
  game.modules.get(MODULE_ID).api = API;
});
Hooks.once("devModeReady", ({ registerPackageDebugFlag }) => registerPackageDebugFlag(MODULE_ID));

function rowId(row) {
  const { sceneId, entryId, documentId, pageId } = (row[0] ?? row).dataset;
  return sceneId ?? pageId ?? entryId ?? documentId;
}

// Foundry 13 passes a row to callback. Version 14 passes the event and the row to onClick.
function menuItem(label, icon, visible, callback) {
  const key = MODULE_ID + "." + label;
  if (game.release.generation < 14)
    return { name: key, icon: '<i class="fa-solid fa-' + icon + '"></i>', condition: visible, callback };
  return { label: key, icon: "fa-solid fa-" + icon, visible, onClick: (event, row) => callback(row) };
}

Hooks.on("getSceneContextOptions", (app, items) => {
  if (!game.user.isGM) return;
  const getScene = (row) => game.scenes.get(rowId(row));
  const saved = (row) => getScene(row)?.getFlag(MODULE_ID, "transition");
  const edit = (row) => new TransitionForm({ scene: getScene(row) }).render({ force: true });
  items.push(
    menuItem("label.createTransition", "plus-square", (row) => getScene(row) && !saved(row), edit),
    menuItem("label.editTransition", "pen-to-square", saved, edit),
    menuItem("label.playTransition", "play-circle", saved, (row) => {
      const flag = saved(row);
      const options = new SceneTransitionOptions(flag.options ?? flag, worldDefaults());
      return API.macro({ ...options, sceneID: getScene(row).id }, true);
    }),
    menuItem(
      "endSceneTransition",
      "stop-circle",
      (row) => Boolean(SceneTransition.activeTransition || saved(row)?.options?.gmHide),
      () => API.end(),
    ),
    menuItem("label.deleteTransition", "trash", saved, (row) => getScene(row).unsetFlag(MODULE_ID, "transition")),
  );
});

Hooks.on("getJournalEntryContextOptions", (app, items) => {
  if (!game.user.isGM) return;
  items.push(
    menuItem(
      "label.playTransitionFromJournal",
      "play-circle",
      (row) => game.journal.has(rowId(row)),
      (row) => playJournal(game.journal.get(rowId(row))),
    ),
  );
});

Hooks.on("getJournalEntryPageContextOptions", (app, items) => {
  if (!game.user.isGM) return;
  const page = (row) => app.document?.pages?.get(rowId(row));
  items.push(
    menuItem(
      "label.playTransitionFromJournal",
      "play-circle",
      (row) => Boolean(page(row)),
      (row) => playPage(page(row)),
    ),
  );
});

function addJournalButton(sheet, html) {
  if (!game.user.isGM || !game.settings.get(MODULE_ID, CONSTANTS.SETTING.SHOW_JOURNAL_HEADER)) return;
  const header = (html.jquery ? html[0] : html).querySelector(".window-header");
  if (!header || header.querySelector(".play-transition") || !sheet.document?.pages?.size) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "play-transition header-control fa-solid fa-play-circle icon";
  button.title = game.i18n.localize("scene-transitions.label.playTransitionFromJournal");
  button.setAttribute("aria-label", button.title);
  button.addEventListener("click", () =>
    playPage(sheet.document.pages.get(sheet.pageId) ?? sheet.document.pages.contents[0]),
  );
  header.querySelector(".window-title")?.after(button);
}
Hooks.on("renderJournalEntrySheet", addJournalButton);
Hooks.on("renderJournalSheet", addJournalButton);
