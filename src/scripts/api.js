import Logger from "./logger.js";
import { SceneTransition } from "./scene-transition.js";
import { sceneTransitionsSocket } from "./socket.js";

/** Receive a transition from socketlib and mark it as local playback. */
async function executeActionArr(...inAttributes) {
  if (!Array.isArray(inAttributes)) {
    throw Logger.error("executeActionArr | inAttributes must be of type array");
  }
  let [options] = inAttributes;
  options = {
    ...options,
    fromSocket: true,
  };
  this.executeAction(options);
}

/**
 * Execute action
 * @param {object} options
 * @returns
 */
async function executeAction(options) {
  if (options?.action === "end") {
    await SceneTransition?.activeTransition?.destroy();
    return;
  } else {
    await SceneTransition?.activeTransition?.destroy(true);
  }

  const sceneTransition = new SceneTransition(false, options, undefined);
  sceneTransition.render();
}

/** Receive a macro request without broadcasting it again. */
async function macroArr(...inAttributes) {
  if (!Array.isArray(inAttributes)) {
    throw Logger.error("macroArr | inAttributes must be of type array");
  }
  let [options, showMe] = inAttributes;
  options = {
    ...options,
    fromSocket: true,
  };

  macro(options, showMe);
}

/**
 * Show a transition to the selected users.
 * @param {Partial<Omit<typeof import("./constants.js").default.DEFAULT_SETTING, "sceneID" | "users">> & {sceneID?: string | false, users?: string[], action?: "end"}} options Transition settings and optional user IDs.
 * @param {boolean} [showMe] Include the user who triggered the macro.
 */
async function macro(options, showMe) {
  if (options.fromSocket) {
    executeAction(options);
    return;
  }

  options.fromSocket = true;

  const userId = game.user.id;
  const users = options?.users;

  if (users?.length) {
    if (showMe && !users.includes(userId)) {
      users.push(userId);
    } else if (!showMe) {
      options.users = users.filter((name) => name !== userId);
    }
    sceneTransitionsSocket.executeForUsers("executeAction", options.users, options);
  } else {
    if (showMe) {
      sceneTransitionsSocket.executeForEveryone("executeAction", options);
    } else {
      sceneTransitionsSocket.executeForOthers("executeAction", options);
    }
  }
}

const API = {
  /** Handle an incoming socket action. */
  executeActionArr,
  /** Start or stop playback locally. */
  executeAction,
  /** Handle a macro received through socketlib. */
  macroArr,
  /** Request playback for the selected users. */
  macro,
};

export default API;
