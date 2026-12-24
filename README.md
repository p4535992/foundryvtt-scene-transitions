# Scene Transitions

Scene Transitions lets a GM show players a title card, an image or a video while the next scene loads. You can also show a journal page or run a narration macro without switching scenes.

> [!NOTE]
> This module is in maintenance mode. [Report an issue or request a feature](https://github.com/p4535992/foundryvtt-scene-transitions/issues).

![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-scene-transitions/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)
[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fscene-transitions&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=scene-transitions)
![Foundry Core Compatible Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-scene-transitions%2Fmaster%2Fsrc%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange&style=for-the-badge)
![Latest Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-scene-transitions%2Fmaster%2Fsrc%2Fmodule.json&label=Latest%20Release&prefix=v&query=$.version&colorB=red&style=for-the-badge)
[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fscene-transitions%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/scene-transitions/)
![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-scene-transitions/total?style=for-the-badge)
[![Translation status](https://weblate.foundryvtt-hub.com/widgets/scene-transitions/-/287x66-black.png)](https://weblate.foundryvtt-hub.com/engage/scene-transitions/)

![Example of a transition between scenes](wiki/img/scene_transations_video.gif)

[Watch the MP4](wiki/img/scene_transations_video.mp4) · [Macro options](wiki/api.md) · [Changelog](CHANGELOG.md)

## Installation

The manifest lists **Foundry VTT 13** as the minimum and verified generation. **[socketlib](https://github.com/manuelVo/foundryvtt-socketlib)** is required.

1. In Foundry Setup, open **Add-on Modules → Install Module**.
2. Search for **Scene Transitions** or paste the [latest stable manifest URL](https://github.com/p4535992/foundryvtt-scene-transitions/releases/latest/download/module.json) into **Manifest URL**.
3. Install the module and its dependency. In your world, open **Manage Modules**, enable **socketlib** and **Scene Transitions**, then save.

For Foundry VTT 9, use the [legacy manifest](https://raw.githubusercontent.com/DM-miX/scene-transitions/master/module.json).

## Play a transition

1. As GM, right-click a scene and choose **Create Transition**.
2. Add text, choose a background image or video, and set the duration and fades. Enable **Activate Scene** to switch scenes during playback.
3. Select **Save and Close**. Right-click the scene again and choose **Play Transition**.

Use **Edit Transition** to update a saved transition or **Delete Transition** to remove it. In module settings, **Configure Default Options** sets the starting values for new transitions.

![Editing a transition](wiki/img/preview.png)
![Transition preview](wiki/img/preview2.png)

### From a journal

Choose **Play Transition From Journal** in the context menu. If the entry has several pages, select one to display. The optional **Play as Transition** header button uses the first page. Toggle it with **Display Journal Button** in the module settings.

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
