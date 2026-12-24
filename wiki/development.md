# Developing Scene Transitions

## Local setup

Use Node.js 24.24.0 from [.nvmrc](../.nvmrc) and npm 11.21.3 from [package.json](../package.json). The supported Node range is `>=24.14.1 <25`. Run the following commands at the repository root in a fresh checkout.

```sh
npm ci
npm run check
npm run pack
npm run verify:package
```

`npm ci` installs the locked tools. Outside CI, the prepare script selects the local `.githooks` directory unless you already use another hooks path. The pre-commit hook runs `npm run format:staged`. Keep any existing hooks and call that command from them if needed.

`check` runs ESLint and JSON validation, checks formatting, validates declarations and TypeDoc, runs the Node tests and builds the distribution. It compiles the compendium in temporary storage for verification. Run `pack` once to populate the local installation in `dist/scene-transitions/`.

On Windows PowerShell, use `npm.cmd` and quote the argument separator when a script takes options. For example, `npm.cmd run upstream:check "--" --offline` keeps the check offline.

## Module identity

Keep the ID, title and version in [src/module.json](../src/module.json) and [src/scripts/constants.js](../src/scripts/constants.js) synchronized. Match the package name and version and refresh the lockfile with `npm install --package-lock-only` after a version change. Keep the existing module ID so saved scene flags, settings and macros continue to work.

| Source                                | Result                                                       |
| ------------------------------------- | ------------------------------------------------------------ |
| `src/module.js` and `src/scripts/`    | Vite bundles the ES module as `module.js`.                   |
| `src/styles/module.scss`              | Vite compiles the stylesheet to `styles/module.css`.         |
| `src/lang/`                           | Each translation file has a single `scene-transitions` root. |
| `src/templates/`                      | Foundry loads the original Handlebars templates.             |
| `packs-src/scene-transitions-macros/` | The Foundry CLI builds the macro database under `packs/`.    |

## Local Foundry world

Create a local `foundryconfig.json` using [the example](../foundryconfig.example.json). Set `dataPath` to an absolute path ending in `Data`. Configure a profile for your installed Foundry version using its Node entry point or its desktop executable. Keep the config out of Git.

1. Run `npm run dev` for a development build. Run `npm run link` to link it to `Data/modules/scene-transitions`. The command refuses to replace an existing installation.
2. Start Foundry normally or use `npm run foundry` with the configured default profile. Enable Scene Transitions on Foundry 14 in a test world.
3. Use `npm run watch` to rebuild files as you edit. For the Vite proxy, run `npm run hot` and open `http://127.0.0.1:30001`. The default Foundry URL is `http://127.0.0.1:30000`.

### Check playback with two clients

The Node tests use substitutes for Foundry's native query registry and users. Before changing the verified generation, open a test world as GM and in a second browser session as a player. Click inside both clients to allow audio.

1. Save a transition on scene A with a transparent image, audio, text and zero duration. Reopen it and check the values. Give scene B a video and a different font size.
2. Play B, dismiss it as GM, then play A. Both clients should load the right scene and show only its media and text. Start another slide during a fade and check that the old timer leaves it open.
3. Dismiss a slide as a player and check that the GM still sees it. Enable **Hide for GM** on a saved transition, then test **End Scene Transition** from its context menu.
4. Choose an image folder and enter several tips. Compare the selected image and text on both clients. With Share Media enabled, check that its selector receives the fixed media path.
5. Play the second page of a journal from its header and the first page from the directory. Run the [macro example](api.md) and check that the active scene stays the same.
6. On Foundry 14, open **Scene Configuration → Transitions**. Try a RollTable in **Play preview** and confirm the player sees nothing. Save and reopen the scene to check the selected table.
7. Activate the scene normally and check for one shared result. Visit another scene privately and return. Only the GM should see that visit. Test a linked scene result and confirm it leaves the destination unchanged.
8. Disable **Play on scene open** and switch away and back. Verify that **Play Transition** still works and that saving a scene with no transition leaves its flags untouched.
9. In **Library**, create two presets and add them to the playlist. Pause, resume and skip from the GM overlay. Check that the player follows each action. Run a players-only macro with `waitUntilFinished: true` and ensure it resolves after the last slide.
10. Add a **Play Transition** Region behavior and choose **Only the triggering user**. Check that a player token entering the region plays the slide on that client.
11. Open **Scenes → Scene Transitions** as GM. Preview a configured scene locally and then use **Players only**. Close and reopen the launcher. Confirm it still controls the player and leaves the active scene unchanged.
12. Step forward and back in a playlist with a RollTable. Both viewers should see the original result. Verify that the time bar pauses, that manual slides omit it and that **Loading scene…** disappears on the destination's `canvasReady`.

## Runtime and queries

`src/scripts/core/transition-manager.js` resolves choices once, dispatches through `src/scripts/socket/module-socket.js` and tracks the current sequence. `transition-player.js` owns the overlay, timers, canvas wait and media. The providers select tables, journals and folders. The native Region behavior is declared in the manifest and registered during initialization.

The module registers `scene-transitions.executeAction` and `scene-transitions.wait` in `CONFIG.queries`. Each receiver resolves the sender from the Foundry query context and authorizes an active GM. Group commands use `foundry.documents.User.queryMany`. A bounded `User.query` waits up to four seconds for a playback ID and repeats while active. Previews and private visits run locally.

## Compendium edits

Normal builds and `npm run clean` preserve the installed compendium. Close the world before replacing either copy. Choose the direction that matches where you edited the data.

- If you edited the JSON, `npm run pack -- --force` replaces the built database.
- If you edited the macro in Foundry, `npm run unpack -- --force` replaces the JSON sources. Review the diff before committing. Keep document IDs and `_key` values intact.

Both operations refuse an existing destination without `--force`. Preserve any edits in the destination first.

## Checks and releases

Use `npm run lint`, `npm run format:check` or `npm test` for focused checks. `npm run format` applies Prettier. `npm run types:check` generates declarations under `.generated/types/` and validates [the example consumer](../tests/types/consumer.js). `npm run docs:check` builds `.generated/reference/index.html`. See [the build scripts](../build/README.md) for individual commands.

Keep changes under **Unreleased** in [CHANGELOG.md](../CHANGELOG.md) until you choose a release version. Add a dated heading such as `## [14.1.0] - 2026-12-25` with a category such as `### Fixed` and a list of changes. For a local packaging check using that existing entry, run

```sh
npm run release:prepare -- --tag 14.1.0 --repository p4535992/foundryvtt-scene-transitions
npm run verify:package -- --artifacts artifacts --tag 14.1.0 --repository p4535992/foundryvtt-scene-transitions
```

These commands build in an isolated directory and check that `artifacts/module.json` matches the manifest in `artifacts/module.zip` byte for byte. The ZIP contains the `scene-transitions/` directory and the freshly compiled pack. Local preparation does not publish anything.

GitHub Actions offers manual **Check** and **Create Release** workflows. To publish a new release, select the intended revision, a new version with a matching dated changelog entry and the stable or prerelease channel. Use the version without a leading `v`. The workflow runs checks and verifies the package before uploading the release assets.

## Template updates

The build and release tools come from [foundryvtt-module-template at 1292b7d](https://github.com/p4535992/foundryvtt-module-template/tree/1292b7d9f6fead06de96a2bff86fb58a23d70830). Run `npm run upstream:check -- --offline` to validate the comparison list, or `npm run upstream:check` to compare [upstream.json](../upstream.json) against the template on GitHub. Review changes manually. The template's sample runtime and its optional dependencies are separate from Scene Transitions.
