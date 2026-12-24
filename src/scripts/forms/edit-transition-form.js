import CONSTANTS, { MODULE_ID } from "../constants.js";
import { SceneTransitionOptions, worldDefaults } from "../scene-transition-options.js";
import { styleSlide } from "../scene-transition.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Edit a scene or the world defaults using the same native Foundry form. */
export default class TransitionForm extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    tag: "form",
    classes: ["scene-transitions-form", "standard-form"],
    position: { width: 530, height: 730 },
    window: { icon: "fa-solid fa-clapperboard", resizable: true },
    form: {
      /** Persist the submitted settings before closing. */
      handler: TransitionForm.save,
      closeOnSubmit: true,
    },
    actions: {
      /** Reset the default options. */
      reset: TransitionForm.reset,
      /** Open the Share Media selector. */
      share: TransitionForm.share,
    },
  };

  static PARTS = { form: { template: CONSTANTS.TEMPLATE.EDIT_TRANSITION_FORM } };

  /** @param {{scene?: object} & Record<string, unknown>} [options] Scene or world editor configuration. */
  constructor({ scene, ...options } = {}) {
    super({ ...options, id: scene ? "scene-transitions-form-" + scene.id : "scene-transitions-defaults" });
    this.scene = scene;
  }

  /** Identify the scene being edited, including when multiple editors are open. */
  get title() {
    return this.scene
      ? game.i18n.localize("scene-transitions.editSceneTransition") + " — " + this.scene.name
      : game.i18n.localize("scene-transitions.configureDefaultOptions");
  }

  /** Populate the form from plain settings, accepting flags written by older versions. */
  async _prepareContext() {
    const saved = this.scene?.getFlag(MODULE_ID, "transition");
    return {
      ...new SceneTransitionOptions(saved?.options ?? saved ?? {}, worldDefaults()),
      isEdit: Boolean(this.scene),
      canShare:
        game.modules.get("share-media")?.active && typeof game.modules.get("share-media").api?.share === "function",
    };
  }

  /** Update only this editor's preview. Previewing never activates a scene or broadcasts a slide. */
  _onRender(context, options) {
    super._onRender(context, options);
    const form = this.element;
    const preview = form.querySelector(".scene-transitions-preview");
    const update = () => {
      const data = new foundry.applications.ux.FormDataExtended(form).object;
      const slide = new SceneTransitionOptions(data);
      styleSlide(preview, slide, true);
      preview.querySelector(".scene-transitions-content").innerHTML = slide.content;
      const audio = form.querySelector("audio");
      if (slide.audio !== (audio.getAttribute("src") ?? "")) {
        audio.pause();
        if (slide.audio) audio.src = slide.audio;
        else audio.removeAttribute("src");
      }
      audio.hidden = !slide.audio;
      audio.volume = slide.volume;
    };
    form.oninput = update;
    form.onchange = update;
    update();
  }

  /** Store only plain, normalized form values. */
  static async save(event, form, formData) {
    const options = { ...new SceneTransitionOptions(formData.object) };
    if (this.scene) await this.scene.setFlag(MODULE_ID, "transition", { options });
    else await game.settings.set(MODULE_ID, CONSTANTS.SETTING.DEFAULT_OPTIONS, options);
  }

  /** Restore world defaults, then refresh the form. */
  static async reset() {
    await game.settings.set(MODULE_ID, CONSTANTS.SETTING.DEFAULT_OPTIONS, { ...CONSTANTS.DEFAULT_SETTING });
    await this.render();
  }

  /** Open the optional Share Media selector for the currently selected background. */
  static async share() {
    const src = this.element.elements.namedItem("bgImg").value;
    if (!src) return ui.notifications.warn(game.i18n.localize("scene-transitions.noMedia"));
    await game.modules.get("share-media")?.api?.share(src);
  }
}
