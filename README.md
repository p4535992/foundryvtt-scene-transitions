# Scene Transitions

Scene Transitions lets a GM show players a title card, an image or a video while the next scene loads. You can also show a journal page or run a narration macro without switching scenes.

> [!NOTE]
> This module is in maintenance mode. [Report an issue or request a feature](https://github.com/p4535992/foundryvtt-scene-transitions/issues).

<!-- prettier-ignore -->
![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-scene-transitions/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)
[![Forge Installs](<https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fscene-transitions&colorB=006400&style=for-the-badge>)](https://forge-vtt.com/bazaar#package=scene-transitions)
![Foundry Core Compatible Version](<https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-scene-transitions%2Fmaster%2Fsrc%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange&style=for-the-badge>)
![Latest Version](<https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-scene-transitions%2Fmaster%2Fsrc%2Fmodule.json&label=Latest%20Release&prefix=v&query=$.version&colorB=red&style=for-the-badge>)
[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fscene-transitions%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/scene-transitions/)
![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-scene-transitions/total?style=for-the-badge)

![Example of a transition between scenes](wiki/img/scene_transations_video.gif)

[Watch the MP4](wiki/img/scene_transations_video.mp4) · [Macro options](wiki/api.md) · [Changelog](CHANGELOG.md)

## Installation

This branch targets **Foundry VTT 14** and keeps **13** as the minimum generation. **[socketlib](https://github.com/manuelVo/foundryvtt-socketlib)** is required. See the [changelog](CHANGELOG.md) for changes awaiting release.

1. In Foundry Setup, open **Add-on Modules → Install Module**.
2. Search for **Scene Transitions** or paste the [latest stable manifest URL](https://github.com/p4535992/foundryvtt-scene-transitions/releases/latest/download/module.json) into **Manifest URL**.
3. Install the module and its dependency. In your world, open **Manage Modules**, enable **socketlib** and **Scene Transitions**, then save.

For Foundry VTT 9, use the [legacy manifest](https://raw.githubusercontent.com/DM-miX/scene-transitions/master/module.json).

## Play a transition

1. As GM in Foundry 14, open **Scene Configuration → Transitions** and click **Create Transition**. The scene's right-click menu also opens this tab.
2. Add text in **Content**, choose an image or video in **Media**, then set audio and fades in **Playback**. Click **Play preview** to try the unsaved settings in the tab. Only you see and hear this preview.
3. Leave **Play on scene open** enabled for automatic playback and click **Save Changes**. Disable it for manual playback only.

When the GM activates a scene, the group sees the same transition. A private visit or a login plays it only on that client. Returning to a scene plays it again. Redrawing the canvas or switching levels within the same scene keeps the current slide.

Right-click a scene and choose **Play Transition** to start it manually. **Audience → Activate Scene** controls whether that command also switches scenes. Use **Edit Transition** to update a saved transition or **Delete Transition** to remove it. Foundry 13 uses the standalone editor. In module settings, **Configure Default Options** sets the starting values for new transitions.

![Foundry 14 scene configuration with live preview and a selected RollTable](wiki/img/scene-transitions-tab-v14.png)

[Earlier editor](wiki/img/preview.png) · [Earlier preview](wiki/img/preview2.png)

### End a transition

Click **×** at the top of the slide to dismiss it early. With **End Transition for Everyone** enabled, the GM's button closes the slide for all viewers. **Allow Players to End Transition** lets each player dismiss their own slide. Set **Duration** to **0** to keep a slide open until someone dismisses it.

If you use **Hide for GM**, right-click the configured scene and choose **End Scene Transition**. You can also run this script macro as GM to end the slide for everyone.

```js
await game.modules.get("scene-transitions").api.end();
```

### Choose what appears

- For a transparent PNG over the map, enable **Show the scene behind the image** and set **Opacity** to **1** to preserve the image's own transparency.
- For a different tip or piece of lore each time, enter one choice per line in **Random text**. Use **Random image folder** to pick an image from a folder in User Data. The GM's client makes each choice once and sends the result to all viewers.
- With **Share Media** enabled, choose a fixed image or video and click **Open in Share Media** to select recipients in that module.

### Randomize a transition with a RollTable

Select a world RollTable next to **Play on scene open**. Click **Play preview** to try a roll before saving.

- Use the result's name for a caption and its image for a background. A result with no name can use its description. Missing fields keep the scene's own choices.
- For a complete alternative, drag a configured scene into the table as a document result. Its text, media, timing and appearance play over the original destination. The original audience settings apply. Linked scenes do not roll their own tables.
- Foundry uses the table's formula and ranges. The first matching result is used. Previewing and playing leave the chat and drawn flags untouched. Results may repeat.

The activating GM rolls once for the group. A private visit uses that user's access to the table and linked scene. When a result is unavailable, the module falls back to the scene's settings.

### From a journal

Choose **Play Transition From Journal** in the context menu. If the entry has several supported pages, select one to display. The play button in the journal header uses the current page. Toggle it with **Display Journal Button** in the module settings.

[See journal playback](wiki/img/scene_transiction_journal_page_feature.gif)

### From a macro

Import **Scene Transaction Example** from the **Scene Transitions Macros** compendium, or try this script macro to show a five-second title card to everyone, including yourself.

```js
await game.modules
    .get("scene-transitions")
    .api.macro(
        { sceneID: false, activateScene: false, content: "<p>Three days later…</p>", delay: 5000, gmHide: false },
        true,
    );
```

If you have a macro from Foundry 9, replace `Transition.macro(options, showMe)` with `game.modules.get("scene-transitions").api.macro(options, showMe)`. See the [API guide](wiki/api.md) for all playback options.

## Support and credits

Thanks to Larkinabout, p4535992 and everyone who contributed fixes and feedback. You can support [Larkinabout on Ko-fi](https://ko-fi.com/larkinabout) or [p4535992 on Patreon](https://www.patreon.com/p4535992).

[GitHub Issues](https://github.com/p4535992/foundryvtt-scene-transitions/issues) · [Bug Reporter](https://foundryvtt.com/packages/bug-reporter/) · [Developer guide](wiki/development.md)

## License

See the [MIT license](LICENSE), [third-party notices](THIRD_PARTY_NOTICES.md) and [Foundry VTT license](https://foundryvtt.com/article/license/).
