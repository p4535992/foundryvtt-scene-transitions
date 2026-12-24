import { SceneTransition } from "./transition-player.js";
import { resolveChoices, sceneOptions, SceneTransitionOptions, worldDefaults } from "./transition-options.js";
import { getPreset, listPresets, validateOptions } from "./library.js";
import { moduleSocket, registerQuery } from "../socket/module-socket.js";

let request = 0;
let activationTimer;
let localSession;

/** Resolve a saved preset sequence or a macro's list on its sender before dispatch.
 * @param {object} input Playback settings.
 * @param {Array<string|object>} [items] Ordered slide inputs.
 */
export async function resolveSlides(input, items) {
  if (!items && input.playlist) {
    const presets = listPresets();
    items = input.playlist
      .split(",")
      .map((id) => presets.find((p) => p.id === id)?.options)
      .filter(Boolean);
    if (!items.length) ui.notifications.warn(game.i18n.localize("scene-transitions.missingPlaylist"));
  }
  if (!items?.length) return [await resolveChoices(input)];
  const slides = [];
  for (const item of items) {
    const data = typeof item === "string" ? getPreset(item).options : validateOptions(item, { playback: true });
    const options = { ...data, playlist: "" };
    for (const key of ["gmHide", "gmEndAll", "allowPlayersToEnd", "showUI", "waitForCanvas"]) {
      if (input[key] !== undefined) options[key] = input[key];
    }
    slides.push(await resolveChoices(options));
  }
  return slides;
}

function playItem(payload, index, backdrop) {
  const { playbackId, autoSceneId, sceneID, activateScene, preview, local, slides } = payload;
  const opaque = (slide) => slide && !new SceneTransitionOptions(slide, worldDefaults()).transparent;
  const item = {
    ...(slides?.[index] ?? payload),
    playbackId,
    autoSceneId,
    sceneID,
    activateScene,
    preview,
    index,
    count: slides?.length ?? 1,
    coverNext: opaque(slides?.[index + 1]),
    coverPrevious: opaque(slides?.[index - 1]),
  };
  if (local) item.gmEndAll = false;
  if (preview) Object.assign(item, { gmHide: false, allowPlayersToEnd: true });
  const send = (action) => (local ? executeAction({ action, playbackId }) : control(action, { playbackId }));
  return SceneTransition.play(item, send, backdrop);
}

async function runSequence(session, payload, first) {
  let current = first;
  while (true) {
    const reason = await current.finished;
    if (session !== localSession || !["finished", "skipped", "previous"].includes(reason)) return reason;
    const index = current.index + (reason === "previous" ? -1 : 1);
    if (!payload.slides?.[index]) return reason;
    current = await playItem(payload, index, session.backdrop);
  }
}

/** Execute an authorized query on this viewer without rebroadcasting it. */
export async function executeAction(payload) {
  const current = SceneTransition.activeTransition;
  if (payload.action) {
    if (!current || (payload.playbackId && payload.playbackId !== current.id)) return false;
    switch (payload.action) {
      case "end":
        current.destroy(false, "ended");
        break;
      case "skip":
        current.destroy(false, "skipped");
        break;
      case "previous":
        if (current.index === 0) return false;
        current.destroy(false, "previous");
        break;
      case "pause":
        current.setPaused(true);
        break;
      case "resume":
        current.setPaused(false);
        break;
      default:
        throw new Error("Unknown transition command.");
    }
    return true;
  }
  const session = {
    id: payload.playbackId,
    finished: null,
    backdrop: payload.slides?.length > 1 ? document.createElement("div") : null,
  };
  localSession = session;
  const first = await playItem(payload, 0, session.backdrop);
  session.finished = runSequence(session, payload, first)
    .catch((error) => {
      console.error("Scene Transitions | Sequence failed", error);
      return "error";
    })
    .finally(() => session.backdrop?.remove());
  return true;
}

async function waitForViewer({ playbackId }) {
  if (!localSession || localSession.id !== playbackId) return "replaced";
  // A bounded query can also wait for long or manually dismissed slides.
  let timer;
  try {
    return await Promise.race([
      localSession.finished,
      new Promise((resolve) => {
        timer = setTimeout(() => resolve("playing"), 4000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Install only the two named, GM-authorized Foundry queries. */
export function registerQueries() {
  registerQuery("executeAction", executeAction);
  registerQuery("wait", waitForViewer);
}

function recipients({ audience = "everyone", users }) {
  const ids = new Set(users?.length ? users : game.users.filter((user) => user.active).map((user) => user.id));
  return [...ids].filter((id) => {
    const user = game.users.get(id);
    return (
      user?.active &&
      (audience !== "players" || !user.isGM) &&
      (audience !== "others" || user.id !== game.user.id) &&
      (audience !== "self" || user.id === game.user.id)
    );
  });
}

async function waitForAll(ids, playbackId) {
  await Promise.all(
    ids.map(async (id) => {
      while (game.users.get(id)?.active) {
        let reason;
        try {
          reason = await moduleSocket.executeAsUser("wait", id, { playbackId });
        } catch (error) {
          if (!game.users.get(id)?.active) return;
          throw error;
        }
        if (reason === "error") throw new Error(game.i18n.localize("scene-transitions.queryFailed"));
        if (reason !== "playing") return;
      }
    }),
  );
}

// Keep a disconnect from cancelling scene activation for the remaining viewers.
async function sendToViewers(options, payload) {
  const results = await moduleSocket.executeForUsers("executeAction", recipients(options), payload);
  const delivered = [];
  for (const [user, result] of results) {
    if (result.status === "fulfilled") delivered.push(user.id);
    else {
      Hooks.callAll("sceneTransitions.error", { id: payload.playbackId, userId: user.id, error: result.reason });
      console.warn("Scene Transitions | Query failed", user.id, result.reason);
    }
  }
  if (results.size && !delivered.length) throw new Error(game.i18n.localize("scene-transitions.queryFailed"));
  return delivered;
}

/** Broadcast a GM command. A viewer can dismiss only their permitted local slide. */
export async function control(action, options = {}) {
  if (action === "end" && !options.playbackId) request++;
  const current = SceneTransition.activeTransition;
  if (!game.user.isGM || (current?.preview && !options.playbackId) || options.audience === "self") {
    if (!current || (!game.user.isGM && !current.preview && (action !== "end" || !current.options.allowPlayersToEnd)))
      return;
    await executeAction({ action, playbackId: options.playbackId });
    return;
  }
  const command = options.playbackId ? { action, playbackId: options.playbackId } : { action };
  await sendToViewers(options, command);
}

/** End current playback for the group or dismiss a permitted local slide. */
export async function end() {
  await control("end");
}

async function dispatch(input, { preview = false, privateVisit = false, items, onDispatched } = {}) {
  const local = preview || privateVisit || !game.user.isGM;
  const id = foundry.utils.randomID();
  if (Hooks.call("sceneTransitions.prePlay", { id, options: { ...input }, preview }) === false) return;
  const current = ++request;
  if (!preview) clearTimeout(activationTimer);
  const slides = await resolveSlides(input, items);
  if (request !== current) return;
  const { audience, users, waitUntilFinished, ...rest } = input;
  const payload = {
    ...slides[0],
    playbackId: id,
    sceneID: rest.sceneID || false,
    activateScene: !local && Boolean(rest.activateScene),
    preview,
    local,
  };
  if (rest.autoSceneId) payload.autoSceneId = rest.autoSceneId;
  if (slides.length > 1) payload.slides = slides;
  delete payload.users;
  delete payload.audience;
  delete payload.waitUntilFinished;
  if (local) {
    await executeAction(payload);
    if (waitUntilFinished && localSession?.id === id) await localSession.finished;
    return;
  }
  const scene = payload.sceneID && payload.activateScene && game.scenes.get(payload.sceneID);
  if (scene)
    game.scenes
      .preload(scene.id, { broadcast: true })
      .catch((error) => console.warn("Scene Transitions | Preload failed", error));
  const ids = await sendToViewers({ audience, users }, payload);
  onDispatched?.({ playbackId: id, users: ids, count: slides.length });
  if (scene && current === request) {
    activationTimer = setTimeout(
      () =>
        scene.activate({ updateOptions: { sceneTransitionsPlayed: true } }).catch((error) => {
          Hooks.callAll("sceneTransitions.error", { id, error });
          ui.notifications.error(error.message);
        }),
      payload.fadeIn ?? worldDefaults().fadeIn,
    );
  }
  if (waitUntilFinished) await waitForAll(ids, id);
}

/** Start a request and report validation, selection or delivery failures to integrations. */
export async function start(input, options = {}) {
  try {
    if (!options.legacy) validateOptions(input, { playback: true });
    await dispatch(input, options);
  } catch (error) {
    Hooks.callAll("sceneTransitions.error", { error });
    throw error;
  }
}

/** Separate a group activation from a private visit, login or canvas redraw. */
export function registerScenePlayback() {
  let viewed;
  const enter = async (scene, { shared = false, alreadyPlayed = false } = {}) => {
    if (!shared && viewed === scene?.id) return;
    viewed = scene?.id;
    request++;
    clearTimeout(activationTimer);
    const prior = SceneTransition.activeTransition;
    if (prior?.autoSceneId && prior.autoSceneId !== viewed) prior.destroy(true, "replaced");
    if (!scene || alreadyPlayed) return;
    const options = sceneOptions(scene);
    if (!options?.autoPlay) return;
    await start({ ...options, activateScene: false, autoSceneId: scene.id }, { legacy: true, privateVisit: !shared });
  };
  Hooks.on("updateScene", (scene, changes, operation, userId) => {
    if (changes.active !== true) return;
    return enter(scene, { shared: true, alreadyPlayed: operation.sceneTransitionsPlayed || game.user.id !== userId });
  });
  Hooks.on("canvasInit", (board) => {
    if (game.ready) return enter(board.scene);
  });
  Hooks.on("canvasTearDown", (_board, options) => {
    if (options?.nextScene === null) return enter(null);
  });
  Hooks.once("ready", () => enter(canvas.scene));
}
