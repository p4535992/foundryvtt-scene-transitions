import {
  listPresets,
  getPreset,
  savePreset,
  deletePreset,
  exportTransition,
  importTransition,
} from "../core/library.js";
import { getHistory } from "../core/transition-player.js";

/** Connect the world preset library to the draft currently open in a scene sheet. */
export function bindLibrary(editor, { read, apply, field, refresh }) {
  const root = editor.querySelector('[data-section="library"]');
  if (!root) return;
  const t = (key) => game.i18n.localize("scene-transitions." + key);
  const name = root.querySelector(".st-name");
  const select = root.querySelector(".st-presets");
  const queue = root.querySelector(".st-queue");
  const sequence = field("playlist");
  const ids = () => sequence.value.split(",").filter(Boolean);
  function setOrder(order) {
    sequence.value = order.join(",");
    render(select.value);
    refresh();
  }
  function render(selected) {
    const presets = listPresets();
    select.replaceChildren(...presets.map((row) => new Option(row.name, row.id)));
    if (selected && presets.some((p) => p.id === selected)) select.value = selected;
    for (const button of root.querySelectorAll(".st-library-actions button")) button.disabled = !presets.length;
    const order = ids();
    queue.replaceChildren();
    order.forEach((id, index) => {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = index + 1 + ". " + (presets.find((p) => p.id === id)?.name ?? t("missingPreset"));
      li.append(label);
      for (const [icon, key, offset] of [
        ["arrow-up", "up", -1],
        ["arrow-down", "down", 1],
        ["xmark", "remove", 0],
      ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "icon fa-solid fa-" + icon;
        button.title = t(key);
        button.setAttribute("aria-label", button.title);
        button.disabled = index + offset < 0 || index + offset >= order.length;
        button.addEventListener("click", () => {
          order.splice(index, 1);
          if (offset) order.splice(index + offset, 0, id);
          setOrder(order);
        });
        li.append(button);
      }
      queue.append(li);
    });
  }
  function action(selector, fn) {
    root.querySelector(selector).addEventListener("click", async () => {
      try {
        await fn();
      } catch (error) {
        ui.notifications.warn(error.message);
      }
    });
  }
  action(".st-store", async () => {
    const title = name.value.trim();
    if (
      listPresets().some((p) => p.name === title) &&
      !(await foundry.applications.api.DialogV2.confirm({ window: { title: t("replace") }, content: t("replaceHint") }))
    )
      return;
    render(await savePreset(title, read()));
    name.value = "";
  });
  action(".st-use", () => {
    apply(getPreset(select.value).options);
    render(select.value);
  });
  action(".st-delete", async () => {
    if (
      !(await foundry.applications.api.DialogV2.confirm({ window: { title: t("remove") }, content: t("deleteHint") }))
    )
      return;
    const id = select.value;
    await deletePreset(id);
    setOrder(ids().filter((item) => item !== id));
  });
  action(".st-append", () => setOrder([...ids(), select.value]));
  action(".st-export", () => {
    const file = new Blob([exportTransition(read())], { type: "application/json" });
    const link = document.createElement("a");
    link.download = "scene-transition.json";
    link.href = URL.createObjectURL(file);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  action(".st-import", () => {
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.addEventListener(
      "change",
      async () => {
        try {
          if (!file.files[0]) return;
          apply(importTransition(await file.files[0].text()));
          render(select.value);
        } catch (error) {
          ui.notifications.warn(error.message);
        }
      },
      { once: true },
    );
    file.click();
  });
  const history = root.querySelector(".st-history");
  history.addEventListener("toggle", () => {
    const entries = getHistory().map((row) => {
      const li = document.createElement("li");
      li.textContent =
        new Date(row.time).toLocaleTimeString() +
        " · " +
        (game.scenes.get(row.sceneId)?.name ?? t("tab")) +
        " · " +
        (row.index + 1);
      return li;
    });
    history.querySelector("ol").replaceChildren(...entries);
  });
  editor.querySelector('[data-panel="library"]').addEventListener("click", () => render(select.value));
  render();
}
