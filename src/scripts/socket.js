import { MODULE_ID } from "./constants.js";

export let sceneTransitionsSocket;

/** Register both legacy handler names and accept shared slides only from a GM. */
export function registerSocket(receive) {
  if (sceneTransitionsSocket || !globalThis.socketlib) return;
  const socket = socketlib.registerModule(MODULE_ID);
  if (!socket) return;
  async function handle(options) {
    const sender = game.users.get(this.socketdata.userId);
    if (!sender?.isGM && sender?.id !== game.user.id) return;
    try {
      if (game.settings.get(MODULE_ID, "debug")) {
        console.debug("Scene Transitions |", options.action ?? "play", { scene: options.sceneID, sender: sender.id });
      }
      await receive(options);
    } catch (error) {
      console.error("Scene Transitions | Playback failed", error);
      ui.notifications.error(error.message);
    }
  }
  socket.register("executeAction", handle);
  socket.register("macro", handle);
  sceneTransitionsSocket = socket;
  game.modules.get(MODULE_ID).socket = socket;
}
