/** Choose a supported image in User Data without modifying the folder. */
export async function pickBackground(folder) {
  const picker = foundry.applications.apps.FilePicker.implementation;
  const { files } = await picker.browse("data", folder);
  const images = files.filter((path) => /\.(avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(path));
  if (!images.length) throw new Error(game.i18n.localize("scene-transitions.noImages"));
  return images[Math.floor(Math.random() * images.length)];
}
