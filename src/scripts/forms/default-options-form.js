import CONSTANTS from "../constants.js";
import { Utils } from "../utils.js";

/** Edit the world defaults used when creating transitions. */
export default class DefaultOptionsForm extends FormApplication {
  constructor(...args) {
    super(args);
  }

  /** Use the shared transition form with the default settings title. */
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      template: CONSTANTS.TEMPLATE.EDIT_TRANSITION_FORM,
      title: game.i18n.localize("scene-transitions.configureDefaultOptions"),
      width: 400,
      height: 680,
      closeOnSubmit: true,
      minimizable: true,
      resizable: true,
    });
  }

  /** Supply the saved world settings and their original defaults. */
  async getData() {
    const data = Utils.getSetting(CONSTANTS.SETTING.DEFAULT_OPTIONS) ?? CONSTANTS.DEFAULT_SETTING;

    return { ...data, default: CONSTANTS.DEFAULT_SETTING };
  }

  /** Delegate form actions to the button handler. */
  activateListeners(html) {
    super.activateListeners(html);

    html.on("click", "[data-action]", this.handleButtonClick.bind(this));
  }

  /** Reset the world settings when the reset button is pressed. */
  async handleButtonClick(event) {
    event.preventDefault();
    const clickedElement = $(event.currentTarget);
    const { action } = clickedElement.data();
    switch (action) {
      case "reset": {
        await this.#reset();
        break;
      }
    }
  }

  async #reset() {
    await Utils.setSetting(CONSTANTS.SETTING.DEFAULT_OPTIONS, CONSTANTS.DEFAULT_SETTING);
    this.render(true);
  }

  /** Save the submitted options as world defaults. */
  async _updateObject(event, formData) {
    Utils.setSetting(CONSTANTS.SETTING.DEFAULT_OPTIONS, formData);
  }
}
