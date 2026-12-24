/**
 * Validate macro calls against the declarations generated from the public API.
 * @param {typeof import("../../.generated/types/src/scripts/api.js").default} api Registered module API.
 */
export async function checkConsumer(api) {
  await api.macro({ sceneID: false, content: "Prologue", delay: 5000 }, true);
  await api.macro({ sceneID: "sceneId", activateScene: true, users: ["playerId"] });
  await api.macro({ action: "end" }, true);
  await api.macro({ content: ["One", "Two"], bgImg: ["a.webp", "b.webp"], transparent: true }, true);
  await api.macro({ randomText: "North\nSouth", bgFolder: "worlds/demo/art", delay: 0 }, true);
  await api.end();
  await api.playScene("sceneId", { audience: "players", waitUntilFinished: true });
  await api.playJournal("JournalEntry.entry.JournalEntryPage.page");
  await api.playRollTable("RollTable.table");
  await api.playPlaylist(["First", { content: "{{user.name}}", typewriter: true }]);
  await api.preview({ effect: "pan", waitForCanvas: false });
  await api.setTransition("sceneId", { delay: 0 });
  const saved = api.getTransition("sceneId");
  if (saved) {
    saved.delay.toFixed();
    const restored = api.importTransition(api.exportTransition(saved));
    restored.playlist.split(",");
  }
  api.listPresets().map((preset) => preset.options.bgImg);
  api.getHistory().map((event) => event.time);
  await api.pause();
  await api.resume();
  await api.skip();
  await api.previous();
  // @ts-expect-error Only named audiences are supported.
  await api.play({ audience: "unknown" });
  await api.macro({ rollTable: "tableId", delay: 0 }, true);
  // @ts-expect-error Recipients must be a list of user IDs.
  await api.macro({ users: "playerId" });
  // @ts-expect-error A delay is expressed in milliseconds.
  await api.macro({ delay: "five seconds" });
}
