import API from "../api.js";
import { MODULE_ID } from "../constants.js";

/** A single active GM dispatches each region event, including events triggered by players. */
export function registerRegionBehavior() {
  const type = MODULE_ID + ".play";
  const { DocumentUUIDField, BooleanField } = foundry.data.fields;
  class PlayTransition extends foundry.data.regionBehaviors.RegionBehaviorType {
    static defineSchema() {
      const { TOKEN_MOVE_IN, TOKEN_MOVE_OUT, TOKEN_ENTER, TOKEN_EXIT } = CONST.REGION_EVENTS;
      return {
        events: this._createEventsField({
          events: [TOKEN_MOVE_IN, TOKEN_MOVE_OUT, TOKEN_ENTER, TOKEN_EXIT],
          initial: [TOKEN_MOVE_IN],
        }),
        sceneUuid: new DocumentUUIDField({
          type: "Scene",
          required: false,
          nullable: true,
          label: "scene-transitions.regionScene",
          hint: "scene-transitions.regionHint",
        }),
        triggeringUser: new BooleanField({ label: "scene-transitions.regionUser" }),
        once: new BooleanField({ label: "scene-transitions.regionOnce" }),
      };
    }
    async _handleRegionEvent(event) {
      if (!game.user.isActiveGM) return;
      const scene = this.sceneUuid ? await foundry.utils.fromUuid(this.sceneUuid) : this.scene;
      if (!scene || !API.getTransition(scene.id)) return;
      if (this.triggeringUser && !event.user?.active) return;
      await API.playScene(scene.id, {
        activateScene: false,
        ...(this.triggeringUser ? { users: [event.user.id] } : {}),
      });
      if (this.once) await this.behavior.update({ disabled: true });
    }
  }
  CONFIG.RegionBehavior.dataModels[type] = PlayTransition;
  CONFIG.RegionBehavior.typeIcons[type] = "fa-solid fa-clapperboard";
  CONFIG.RegionBehavior.typeLabels[type] = "scene-transitions.label.playTransition";
  CONFIG.RegionBehavior.typeHints[type] = "scene-transitions.regionHint";
}
