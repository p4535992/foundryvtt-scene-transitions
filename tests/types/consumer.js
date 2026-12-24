/**
 * Validate macro calls against the declarations generated from the public API.
 * @param {typeof import("../../.generated/types/src/scripts/api.js").default} api Registered module API.
 */
export async function checkConsumer(api) {
  await api.macro({ sceneID: false, content: "Prologue", delay: 5000 }, true);
  await api.macro({ sceneID: "sceneId", activateScene: true, users: ["playerId"] });
  await api.macro({ action: "end" }, true);
  // @ts-expect-error Recipients must be a list of user IDs.
  await api.macro({ users: "playerId" });
  // @ts-expect-error A delay is expressed in milliseconds.
  await api.macro({ delay: "five seconds" });
}
