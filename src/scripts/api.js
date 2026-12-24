import { SceneTransition } from "./scene-transition.js";
import { resolveChoices, worldDefaults } from "./scene-transition-options.js";
import { sceneTransitionsSocket } from "./socket.js";

let activationTimer;
let request = 0;

/**
 * Display a slide on this client or dismiss its current slide.
 * @param {object} options Resolved socket payload.
 */
async function executeAction(options) {
  if (options.action === "end") {
    return SceneTransition.activeTransition?.destroy();
  }
  clearTimeout(activationTimer);
  await SceneTransition.play(options, end);
}

/**
 * Dispatch a transition. The caller retains ownership of its options and recipient array.
 * @param {Partial<Omit<typeof import("./constants.js").default.DEFAULT_SETTING, "content"|"bgImg">> & {content?:string|string[], bgImg?:string|string[], sceneID?:string|false, users?:string[], fromSocket?:boolean, action?:"end"}} input Transition settings.
 * @param {boolean} [showMe] Also include the requesting client.
 */
async function macro(input, showMe = false) {
  if (input.fromSocket) return executeAction(input);
  if (!game.user.isGM) {
    if (showMe) return executeAction(await resolveChoices(input));
    return;
  }
  if (!sceneTransitionsSocket) throw new Error(game.i18n.localize("scene-transitions.socketUnavailable"));
  const current = ++request;
  // Skipping an overlay does not cancel its destination. A replacement slide does.
  if (input.action !== "end") clearTimeout(activationTimer);
  const options = { ...(await resolveChoices(input)), fromSocket: true };
  if (current !== request) return;

  // Only the initiating GM activates a scene, even when their own overlay is hidden.
  const scene =
    options.action !== "end" && options.sceneID && options.activateScene && game.scenes.get(options.sceneID);
  if (scene) {
    const preload = game.release.generation >= 14 ? { broadcast: true } : true;
    game.scenes.preload(scene.id, preload).catch((error) => console.warn("Scene Transitions | Preload failed", error));
  }
  if (input.users?.length) {
    const recipients = new Set(input.users);
    if (showMe) recipients.add(game.user.id);
    else recipients.delete(game.user.id);
    options.users = [...recipients];
    await sceneTransitionsSocket.executeForUsers("executeAction", [...recipients], options);
  } else if (showMe) await sceneTransitionsSocket.executeForEveryone("executeAction", options);
  else await sceneTransitionsSocket.executeForOthers("executeAction", options);

  if (scene && current === request) {
    activationTimer = setTimeout(
      () => scene.activate().catch((error) => ui.notifications.error(error.message)),
      options.fadeIn ?? worldDefaults().fadeIn,
    );
  }
}

/** End playback for everyone as GM or dismiss the caller's own slide as a player. */
async function end() {
  if (game.user.isGM) return macro({ action: "end" }, true);
  if (SceneTransition.activeTransition?.options.allowPlayersToEnd) return executeAction({ action: "end" });
}

export default {
  /** Play a transition for a group of users. */
  macro,
  /** End a long transition without waiting for the timer. */
  end,
  /** Play a received transition on this client. */
  executeAction,
  /** Accept the original socket handler's positional argument. */
  executeActionArr: executeAction,
  /** Accept the original macro receiver's positional argument. */
  macroArr: executeAction,
};
