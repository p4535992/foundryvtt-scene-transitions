import CONSTANTS, { MODULE_ID } from "../constants.js";
import { getPreset, getTransition, listPresets } from "../core/library.js";
import { control, start } from "../core/transition-manager.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const label = (key) => game.i18n.localize(MODULE_ID + "." + key);
let launcher;
let live;

/** The launcher only shows slides. Scene activation stays in the scene's own menu. */
class TransitionLauncher extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "scene-transitions-launcher",
    classes: ["standard-form"],
    window: { title: "scene-transitions.launcher.title", icon: "fa-solid fa-clapperboard", resizable: true },
    position: { width: 430, height: 500 },
  };

  static PARTS = { list: { template: CONSTANTS.TEMPLATE.LAUNCHER } };

  /** Show the current world library each time the GM opens the panel. */
  async _prepareContext() {
    const rows = listPresets().map(({ id, name }) => ({ id, name, preset: true }));
    for (const scene of game.scenes) {
      if (scene.visible && scene.getFlag(MODULE_ID, "transition")) rows.push({ id: scene.id, name: scene.name });
    }
    rows.sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang, { numeric: true }));
    return { rows };
  }

  /** Filter locally and read the selected configuration again before playing. */
  _onRender(context, options) {
    super._onRender(context, options);
    const root = this.element;
    const search = root.querySelector("input[type=search]");
    search.addEventListener("input", () => {
      const term = search.value.trim().toLocaleLowerCase();
      let matches = 0;
      for (const row of root.querySelectorAll("[data-source]")) {
        row.hidden = !row.querySelector(".st-title").textContent.toLocaleLowerCase().includes(term);
        if (!row.hidden) matches++;
      }
      root.querySelector(".st-empty").hidden = matches > 0;
    });
    root.querySelector(".st-launch").addEventListener("click", async (event) => {
      const button = event.target.closest("button[data-command]");
      if (!button || !game.user.isGM) return;
      const command = button.dataset.command;
      try {
        const row = button.closest("[data-source]");
        if (!row) {
          if (live) await control(command, live.target);
          return;
        }
        const { source, id } = row.dataset;
        const settings = source === "preset" ? getPreset(id).options : getTransition(id);
        if (!settings) throw new Error(label("tableSceneMissing"));
        const slide = { ...settings, sceneID: source === "scene" ? id : false, activateScene: false };
        if (command === "preview") {
          root.style.visibility = "hidden";
          try {
            return await start({ ...slide, waitUntilFinished: true }, { preview: true });
          } finally {
            root.style.visibility = "";
          }
        }
        const audience = root.querySelector("select").value;
        const name = row.querySelector(".st-title").textContent;
        await this.#broadcast({ ...slide, audience }, name);
      } catch (error) {
        ui.notifications.warn(error.message);
      }
    });
    this.showLive();
    search.focus();
  }

  async #broadcast(slide, name) {
    let broadcast;
    try {
      await start(
        { ...slide, waitUntilFinished: true },
        {
          onDispatched(target) {
            if (!target.users.length) return ui.notifications.warn(label("launcher.noRecipients"));
            broadcast = { target, name, audience: slide.audience };
            live = broadcast;
            launcher?.showLive();
          },
        },
      );
    } finally {
      if (broadcast && live === broadcast) {
        live = null;
        launcher?.showLive();
      }
    }
  }

  /** Controls stay tied to the exact recipients and playback even after a reopen. */
  showLive() {
    const strip = this.element?.querySelector(".st-live");
    if (!strip) return;
    strip.hidden = !live;
    if (!live) return;
    strip.querySelector("small").textContent = label("launcher." + live.audience);
    strip.querySelector("strong").textContent = live.name;
    for (const button of strip.querySelectorAll('[data-command="previous"], [data-command="skip"]')) {
      button.hidden = live.target.count < 2;
    }
  }

  /** A closed launcher never stops the ongoing presentation. */
  _onClose(options) {
    if (launcher === this) launcher = null;
    super._onClose(options);
  }
}

/** Add a single entry point to each GM Scene Directory, including pop-outs. */
export function addLauncher(_app, root) {
  if (!game.user.isGM || root.querySelector(".st-open-launcher")) return;
  const footer = root.querySelector(".directory-footer");
  if (!footer) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "st-open-launcher";
  const icon = document.createElement("i");
  icon.className = "fa-solid fa-clapperboard";
  button.append(icon, label("launcher.title"));
  button.addEventListener("click", () => {
    launcher ??= new TransitionLauncher({ position: { left: Math.max(10, window.innerWidth - 460), top: 100 } });
    launcher.render({ force: true });
  });
  footer.append(button);
}
