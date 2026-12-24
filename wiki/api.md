# Scene Transitions API

After Foundry finishes loading the world, call `game.modules.get("scene-transitions").api.macro(options, showMe)`. The first argument supplies the transition settings. Pass a new object for each call because the module marks dispatched requests and can update the recipient list.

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
- Use milliseconds for the fade times and delay. For video backgrounds, playback uses the video duration. Use pixels for `fontSize` and values between 0 and 1 for opacity and volume.
- Set `bgImg` to an image or video path and `audio` to a separate sound path if needed. Mute the video with `bgMuted` to avoid hearing both tracks.
- `users` accepts Foundry user IDs. An empty list targets everyone. The second argument controls whether to include the caller. `gmHide` also hides the slide on GM clients.
- `showUI` keeps the Foundry interface accessible. `allowPlayersToEnd` lets players dismiss their own slide. With `gmEndAll`, closing the slide as GM ends it for everyone.

Leave `fromSocket` unset. The module uses it to distinguish incoming messages from new requests. A resolved macro call means the request was dispatched. It does not indicate that playback has finished.

The **Scene Transitions Macros** compendium includes a working example called **Scene Transaction Example**.
