import CONSTANTS, { MODULE_ID } from "../constants.js";
import { SceneTransitionOptions, worldDefaults, sceneOptions } from "../core/transition-options.js";
import { bindLibrary } from "./library.js";
import { startEffects, expandText } from "../effects/slide-effects.js";
import { resolveSlides } from "../core/transition-manager.js";
import { scheduleSlideEnd, slidePosition, styleSlide } from "../core/transition-player.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const FLAG_PREFIX = `flags.${MODULE_ID}.transition.options.`;
const previews = new WeakMap();

function editorContext(scene, tab) {
  const saved = sceneOptions(scene);
  const options = saved ?? worldDefaults();
  const tables = {};
  if (scene) {
    for (const table of game.tables.filter((t) => t.visible).sort((a, b) => a.name.localeCompare(b.name))) {
      tables[table.id] = table.name;
    }
    if (options.rollTable && !tables[options.rollTable])
      tables[options.rollTable] = game.i18n.localize("scene-transitions.tableMissing");
  }
  return {
    ...options,
    tables,
    effects: {
      none: "scene-transitions.none",
      zoom: "scene-transitions.zoom",
      pan: "scene-transitions.pan",
      blur: "scene-transitions.blur",
    },
    prefix: tab ? FLAG_PREFIX : "",
    isEdit: Boolean(scene),
    embedded: Boolean(tab),
    create: Boolean(tab && !saved),
    canShare:
      game.modules.get("share-media")?.active && typeof game.modules.get("share-media").api?.share === "function",
    switches: ["activateScene", "allowPlayersToEnd", "gmEndAll", "gmHide", "showUI"].map((key) => ({
      key,
      checkedValue: options[key],
      label: `${MODULE_ID}.form.${key}.label`,
      hint: `${MODULE_ID}.form.${key}.note`,
    })),
  };
}

/** Register a native V14 sheet part without changing the order of other modules' tabs. */
export function registerEditor() {
  Handlebars.registerHelper("sceneTransitionsEditor", editorContext);
  if (!game.user.isGM) return;
  const sheet = foundry.applications.sheets.SceneConfig;
  const tabs = sheet.TABS.sheet.tabs;
  if (tabs.some((tab) => tab.id === MODULE_ID)) return;
  tabs.push({ id: MODULE_ID, label: "scene-transitions.tab", icon: "fa-solid fa-clapperboard" });
  const { footer, ...parts } = sheet.PARTS;
  sheet.PARTS = { ...parts, [MODULE_ID]: { template: CONSTANTS.TEMPLATE.EDIT_TRANSITION_FORM }, footer };
  Hooks.on("renderSceneConfig", (app, root) => {
    const tab = root.querySelector(".scene-transitions-tab");
    if (!tab || !app.isEditable || tab.dataset.initialized) return;
    tab.dataset.initialized = "true";
    stopPreview(app);
    const add = tab.querySelector(".st-add");
    if (add) {
      // Keep new controls outside the form until the GM explicitly creates a slide.
      add.addEventListener(
        "click",
        () => {
          tab.replaceChildren(tab.querySelector("template").content);
          bindEditor(tab, app);
          app.setPosition({ height: "auto" });
        },
        { once: true },
      );
    } else bindEditor(tab, app);
  });
  Hooks.on("closeSceneConfig", stopPreview);
}

/** The scene context menu and the native configuration tab edit the same fields. */
export async function editSceneTransition(scene) {
  const sheet = scene.sheet;
  if (sheet.rendered) sheet.changeTab(MODULE_ID, "sheet");
  else await sheet.render({ force: true, tab: MODULE_ID });
  sheet.element.querySelector(".scene-transitions-tab .st-add")?.click();
}

function stopPreview(app) {
  previews.get(app)?.();
  previews.delete(app);
}

function bindEditor(root, app) {
  const editor = root.querySelector(".st-editor");
  const prefix = root.classList.contains("scene-transitions-tab") ? FLAG_PREFIX : "";
  const form = editor.closest("form");
  const preview = editor.querySelector(".scene-transitions-preview");
  const button = editor.querySelector(".st-play");
  const audio = editor.querySelector("audio");
  const next = editor.querySelector(".st-next");
  const previous = editor.querySelector(".st-previous");
  let effects;
  const time = editor.querySelector(".st-time");
  const meter = preview.querySelector(".st-duration");
  const hint = editor.querySelector(".st-table-hint");
  const field = (key) => form.elements.namedItem(prefix + key);
  const read = () => {
    const data = {};
    for (const key of Object.keys(CONSTANTS.DEFAULT_SETTING)) {
      const input = field(key);
      if (input) data[key] = input.type === "checkbox" ? input.checked : input.value;
    }
    return new SceneTransitionOptions(data);
  };
  let cancelEnd, fadeTimer, animation, pendingRefresh;
  let generation = 0;
  let playing = false;
  function setPlaying(value) {
    playing = value;
    button.replaceChildren();
    const icon = document.createElement("i");
    icon.className = value ? "fa-solid fa-stop" : "fa-solid fa-play";
    button.append(icon, game.i18n.localize(value ? "scene-transitions.stopPreview" : "scene-transitions.playPreview"));
  }
  function stop() {
    generation++;
    cancelAnimationFrame(pendingRefresh);
    cancelEnd?.();
    clearTimeout(fadeTimer);
    animation?.cancel();
    effects?.cancel();
    next.hidden = true;
    next.onclick = null;
    previous.hidden = true;
    previous.onclick = null;
    preview.querySelector("video")?.pause();
    audio.pause();
    if (playing) setPlaying(false);
  }
  function show(slide, live = false) {
    const video = styleSlide(preview, slide, !live);
    preview.querySelector(".scene-transitions-content").innerHTML = expandText(slide.content, app.document?.id);
    const source = audio.getAttribute("src") ?? "";
    if (slide.audio !== source) {
      if (slide.audio) audio.src = slide.audio;
      else audio.removeAttribute("src");
    }
    audio.hidden = !slide.audio;
    audio.volume = slide.volume;
    audio.loop = slide.audioLoop;
    time.value = !slide.delay
      ? "∞"
      : video
        ? game.i18n.localize("scene-transitions.form.video.header")
        : slide.delay / 1000 + " s";
    return video;
  }
  function refresh() {
    stop();
    const options = read();
    if (hint) hint.hidden = !options.rollTable;
    show(options);
  }
  button.addEventListener("click", async () => {
    if (playing) return refresh();
    stop();
    setPlaying(true);
    const current = generation;
    const slides = await resolveSlides(read());
    const step = (index) => {
      if (current !== generation || !editor.isConnected) return;
      if (index === slides.length) return refresh();
      effects?.cancel();
      animation?.cancel();
      cancelEnd?.();
      clearTimeout(fadeTimer);
      audio.pause();
      preview.querySelector("video")?.pause();
      const slide = new SceneTransitionOptions(slides[index]);
      const video = show(slide, true);
      const position = slidePosition(index, slides.length);
      if (position) time.value = position + " · " + time.value;
      effects = startEffects(preview, slide);
      previous.hidden = index === 0;
      previous.onclick = () => step(index - 1);
      next.hidden = index === slides.length - 1;
      next.onclick = () => step(index + 1);
      cancelEnd = scheduleSlideEnd(
        video,
        slide.delay,
        () => {
          if (slide.fadeOut) animation = preview.animate({ opacity: [1, 0] }, slide.fadeOut);
          fadeTimer = setTimeout(() => step(index + 1), slide.fadeOut);
        },
        meter,
      );
      for (const element of [video, slide.audio && audio].filter(Boolean)) {
        element.currentTime = 0;
        element.play().catch((error) => {
          if (current === generation && error.name !== "AbortError") ui.notifications.warn(error.message);
        });
      }
    };
    step(0);
  });
  editor.querySelector(".st-share")?.addEventListener("click", async () => {
    const src = field("bgImg").value;
    if (!src) return ui.notifications.warn(game.i18n.localize("scene-transitions.noMedia"));
    await game.modules.get("share-media")?.api?.share(src);
  });
  for (const item of editor.querySelectorAll("[data-panel]")) {
    item.addEventListener("click", () => {
      for (const sibling of editor.querySelectorAll("[data-panel]")) sibling.ariaPressed = String(item === sibling);
      for (const panel of editor.querySelectorAll("[data-section]"))
        panel.hidden = panel.dataset.section !== item.dataset.panel;
      editor.querySelector(".st-panels").scrollTop = 0;
    });
  }
  // ProseMirror commits its document after the input event. Formatting commands
  // can also change the rich text without dispatching a native input event.
  const queueRefresh = () => {
    cancelAnimationFrame(pendingRefresh);
    pendingRefresh = requestAnimationFrame(refresh);
  };
  editor.addEventListener("input", queueRefresh);
  editor.addEventListener("change", queueRefresh);
  const textObserver = new MutationObserver(queueRefresh);
  const content = editor.querySelector("prose-mirror .editor-content");
  if (content) textObserver.observe(content, { childList: true, subtree: true, characterData: true });
  function apply(options) {
    for (const [key, value] of Object.entries(options)) {
      const input = field(key);
      if (!input) continue;
      if (input.type === "checkbox") input.checked = value;
      else if (key === "content") {
        const replacement = new input.constructor({ value });
        replacement.name = input.name;
        replacement.setAttribute("compact", "");
        textObserver.disconnect();
        input.replaceWith(replacement);
        const area = replacement.querySelector(".editor-content");
        if (area) textObserver.observe(area, { childList: true, subtree: true, characterData: true });
      } else input.value = value;
    }
    refresh();
  }
  bindLibrary(editor, { read, apply, field, refresh });
  let observer;
  previews.set(app, () => {
    stop();
    observer?.disconnect();
    textObserver.disconnect();
  });
  if (prefix) {
    const onTab = () => (root.classList.contains("active") ? refresh() : stop());
    observer = new MutationObserver(onTab);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    onTab();
  } else refresh();
}

/** Edit world defaults using the same controls as the scene tab. */
export default class TransitionForm extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    tag: "form",
    id: "scene-transitions-defaults",
    classes: ["scene-transitions-form", "standard-form"],
    position: { width: 530, height: 730 },
    window: { title: "scene-transitions.configureDefaultOptions", icon: "fa-solid fa-clapperboard", resizable: true },
    form: {
      /** Persist the submitted settings before closing. */
      handler: TransitionForm.save,
      closeOnSubmit: true,
    },
    actions: {
      /** Reset the default options. */
      reset: TransitionForm.reset,
    },
  };

  static PARTS = { form: { template: CONSTANTS.TEMPLATE.EDIT_TRANSITION_FORM } };

  /** Keep previews local to the current editor. */
  _onRender(context, options) {
    super._onRender(context, options);
    stopPreview(this);
    bindEditor(this.element, this);
  }

  /** Stop active preview media when the standalone form closes. */
  _onClose(options) {
    stopPreview(this);
    super._onClose(options);
  }

  /** Store only plain, normalized form values. */
  static async save(event, form, formData) {
    const options = { ...new SceneTransitionOptions(formData.object) };
    await game.settings.set(MODULE_ID, CONSTANTS.SETTING.DEFAULT_OPTIONS, options);
  }

  /** Restore world defaults, then refresh the form. */
  static async reset() {
    await game.settings.set(MODULE_ID, CONSTANTS.SETTING.DEFAULT_OPTIONS, { ...CONSTANTS.DEFAULT_SETTING });
    await this.render();
  }
}
