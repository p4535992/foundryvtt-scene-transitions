# Scene Transitions API

Once Foundry is ready, use `game.modules.get("scene-transitions").api`. A GM can address other users. A player can display local slides. Group playback uses native Foundry 14 queries and requires the GM's **Query User** permission.

```js
const api = game.modules.get("scene-transitions").api;
await api.play({
    content: "<p>Welcome, {{user.name}}.</p>",
    effect: "pan",
    typewriter: true,
    delay: 5000,
    audience: "players",
    waitUntilFinished: true,
});
```

By default, the promise resolves after the selected clients have received the request. Pass `waitUntilFinished: true` to wait for their slides or playlists to end. A duration of zero waits for manual dismissal. Each viewer's screen can also be released by a newer transition.

## Playback methods

| Method                                   | Behavior                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `play(options)`                          | Play a single slide.                                                                                    |
| `playScene(sceneId, overrides?)`         | Read a configured scene and honor its activation setting. Pass `activateScene: false` for a slide only. |
| `playJournal(uuid, options?)`            | Show a page or the first supported page of an entry.                                                    |
| `playRollTable(uuid, options?)`          | Use a RollTable UUID or a world table ID with fallback slide options.                                   |
| `playPreset(nameOrId, overrides?)`       | Play a saved world preset.                                                                              |
| `playPlaylist(items, options?)`          | Show slide objects or preset references in order.                                                       |
| `preview(options)`                       | Test locally without changing scenes. A configured RollTable rolls once per preview.                    |
| `pause()`, `resume()`, `skip()`, `end()` | Pause, resume, advance one item or stop the whole sequence.                                             |
| `previous()`                             | Replay the preceding slide with its original choices. Has no effect on the first slide.                 |
| `isPlaying()`                            | Check whether this client has a transition on screen.                                                   |

A GM can set `audience` to `"everyone"` (default), `"players"`, `"others"` or `"self"`. A nonempty `users` array narrows the audience to those active user IDs. Scene activation changes the world for all users even if a slide targets a subset. Private previews and player calls never activate a scene.

## Presets, playlists and configuration

```js
const api = game.modules.get("scene-transitions").api;
const id = await api.savePreset("Arrival", { content: "Welcome to {{scene.name}}", delay: 2500, effect: "zoom" });
await api.playPlaylist([id, { content: "The gates swing open.", delay: 2000 }], { waitUntilFinished: true });
```

- `getTransition(sceneId)` returns a copy or `null`. `await setTransition(sceneId, changes)` updates only the provided fields.
- `listPresets()` lists copies of the world presets. `savePreset(name, options)` returns an ID and replaces a preset with the same name. `deletePreset(nameOrId)` removes one. Only GMs can update world or scene settings.
- `exportTransition(options)` returns JSON. `importTransition(json)` validates a draft and keeps basic text markup. Review the draft, then use `setTransition` to save. The stored `playlist` field is a comma-separated string of world preset IDs.
- `getHistory()` returns up to 20 local entries, newest first. `clearHistory()` clears them. Previews are excluded.
- Supported effects are `"none"`, `"zoom"`, `"pan"` and `"blur"`. Set `typewriter: true` to reveal the caption progressively. Only `{{user.name}}` and `{{scene.name}}` are substituted.
- `waitForCanvas` defaults to true. A timed transition waits up to 30 additional seconds for the destination scene to load on each client.

## Hooks

Moving back emits `sceneTransitions.end` with `reason: "previous"` for the outgoing slide. The replay keeps the playback ID and emits the usual start and ready events with the earlier index. A pending `waitUntilFinished` call continues waiting for the sequence.

`sceneTransitions.prePlay` runs on the sender before choosing media. Return `false` synchronously to cancel the request. Each viewer receives `sceneTransitions.start` on display and `sceneTransitions.ready` when the overlay is mounted. The latter is independent of Foundry’s `canvasReady`. Listen for `pause`, `resume`, `skip`, `end` and `error` under the same prefix. Slide events include the playback ID, scene ID, zero-based `index`, slide `count`, preview status and a copy of the options. Error events include an `error` object.

```js
const listener = Hooks.on("sceneTransitions.end", ({ sceneId, index, reason }) => {
    console.log("Slide ended", sceneId, index, reason);
});
// Later, remove the listener when the integration stops.
Hooks.off("sceneTransitions.end", listener);
```

## Existing macros

After Foundry finishes loading the world, call `game.modules.get("scene-transitions").api.macro(options, showMe)`. You can reuse the same options object and recipient list. Only a GM can broadcast a slide or activate a scene. Players can pass `true` as the second argument to display a local slide.

```js
await game.modules.get("scene-transitions").api.macro(
    {
        sceneID: false,
        content: "<p>Three days later…</p>",
        fontColor: "#ffffff",
        fontSize: 28,
        bgImg: "",
        bgPos: "center center",
        bgLoop: true,
        bgMuted: true,
        bgSize: "cover",
        bgColor: "#333333",
        transparent: false,
        bgOpacity: 0.7,
        fadeIn: 400,
        delay: 5000,
        fadeOut: 400,
        audio: "",
        volume: 1,
        audioLoop: true,
        allowPlayersToEnd: true,
        gmHide: false,
        gmEndAll: true,
        showUI: false,
        activateScene: false,
        users: [],
    },
    true,
);
```

## Playback

- For a slide, leave `sceneID` and `activateScene` false. To switch scenes, supply the destination scene ID and set `activateScene` to true.
- Use milliseconds for the fade times and delay. Set `delay: 0` to keep the slide open until dismissed. With a positive delay, a video uses its own duration once its metadata loads. Use pixels for `fontSize` and values between 0 and 1 for opacity and volume.
- To show a PNG over the map, set `transparent: true` and `bgOpacity: 1`. The shortcut `bgColor: "transparent"` also works.
- Set `bgImg` to an image or video path and `audio` to a separate sound path if needed. Mute the video with `bgMuted` to avoid hearing both tracks.
- `users` accepts Foundry user IDs. An empty list targets everyone. The second argument controls whether to include the caller. `gmHide` also hides the slide on GM clients.
- `showUI` keeps the Foundry interface accessible. `allowPlayersToEnd` lets players dismiss their own slide. With `gmEndAll`, closing the slide as GM ends it for everyone.

Leave `fromSocket` unset. A resolved macro call indicates that the module dispatched the request. Playback continues until the timer expires or someone dismisses it.

## Random tips and backgrounds

Pass `rollTable` with a world RollTable ID to use a result's caption and image or a linked scene's transition. The GM rolls once per broadcast. Review [the scene and RollTable settings](../README.md#randomize-a-transition-with-a-rolltable) for how results are selected. `autoPlay` controls automatic playback on configured scenes. Explicit macro calls always play.

```js
const table = game.tables.getName("Travel encounters");
if (table) await game.modules.get("scene-transitions").api.macro({ rollTable: table.id, delay: 5000 }, true);
```

Pass arrays of formatted strings and image paths to pick one of each for all viewers. Alternatively, `randomText` accepts newline-separated plain text and `bgFolder` accepts a folder relative to User Data. Nonempty lines take priority over `content`. If the folder has no usable images, playback falls back to `bgImg`.

```js
const api = game.modules.get("scene-transitions").api;
await api.macro(
    {
        content: ["<p>The gate closes at sunset.</p>", "<p>The ferry runs at dawn.</p>"],
        bgImg: ["icons/svg/anchor.svg", "icons/svg/book.svg"],
        delay: 0,
    },
    true,
);
```

## End playback

In a separate macro, call `await game.modules.get("scene-transitions").api.end()`. A GM ends playback for everyone, even with `gmHide` enabled. A player dismisses their own slide if allowed. For a particular audience, the GM can call `await game.modules.get("scene-transitions").api.macro({ action: "end", users: ["playerId"] }, false)`.

The **Scene Transitions Macros** compendium includes a working example called **Scene Transaction Example**.
