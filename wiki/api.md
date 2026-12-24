# Scene Transitions API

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
