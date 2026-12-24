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

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="wiki/img/v14/player-view.png">
  <img src="wiki/img/v14/player-view.gif" alt="Player view of the Moonkeep and Emberlight title cards with animated text" width="688">
</picture>

[Watch in WebM](wiki/img/v14/player-view.webm) · [Foundry 14 screenshots and demos](wiki/gallery.md) · [Macro options](wiki/api.md) · [Changelog](CHANGELOG.md)

## Installation

Scene Transitions **14.1.0** requires **Foundry VTT 14**. Shared playback uses Foundry's native user queries and requires no additional module.

**Upgrading from 14.0.0?** Saved transitions now play on scene entry by default. To keep a transition manual, turn off **Play on scene open** in **Scene Configuration → Transitions** and save the scene.

1. In Foundry Setup, open **Add-on Modules → Install Module**.
2. Search for **Scene Transitions** or paste the [latest stable manifest URL](https://github.com/p4535992/foundryvtt-scene-transitions/releases/latest/download/module.json) into **Manifest URL**.
3. Install the module. In your world, open **Manage Modules**, enable **Scene Transitions**, then save.

For Foundry VTT 9, use the [legacy manifest](https://raw.githubusercontent.com/DM-miX/scene-transitions/master/module.json).

## Play a transition

1. As GM in Foundry 14, open **Scene Configuration → Transitions** and click **Create Transition**. The scene's right-click menu also opens this tab.
2. Add text in **Content**, choose an image or video in **Media**, then set audio and fades in **Playback**. Click **Play preview** to try the unsaved settings in the tab. Only you see and hear this preview.
3. Leave **Play on scene open** enabled for automatic playback and click **Save Changes**. Disable it for manual playback only.

When the GM activates a scene, the group sees the same transition. A private visit or a login plays it only on that client. Returning to a scene plays it again. Redrawing the canvas or switching levels within the same scene keeps the current slide.

Right-click a scene and choose **Play Transition** to start it manually. **Audience → Activate Scene** controls whether that command also switches scenes. Use **Edit Transition** to update a saved transition or **Delete Transition** to remove it. In module settings, **Configure Default Options** sets the starting values for new transitions.

<img src="wiki/img/v14/effects.png" width="600" alt="Foundry 14 scene settings with a Moonkeep preview, slow zoom, typewriter text and loading options">

### Play a saved transition without changing scenes

As GM, click **Scene Transitions** at the bottom of the **Scenes** sidebar. Search by name and check the **Preset** or **Scene** label when two entries have the same title.

- Use the eye to preview locally. Close the preview to return to the same search.
- Select **Everyone** or **Players only**, then click **Play**. The map stays put even if the scene normally activates on playback.
- The controls above the results follow the presentation you sent. You can reopen the panel to control a players-only presentation. Changing the audience selector affects the next launch.

[See the GM launcher](wiki/img/v14/launcher.png)

### Control playback

As GM, click **Pause** to freeze the slide, text effects and media. Click **Resume** to continue. **Next** and **Previous slide** move through a playlist in the overlay or local preview. Going back replays the same slide with its original image, text and RollTable result. Starting a new playback rolls again.

The thin bar in the GM view and local preview shows the remaining slide time. It pauses with playback and stays hidden for manual slides and reduced motion. If the timer ends before the destination is ready, **Loading scene…** appears while **Keep the slide visible until the scene is ready** is enabled. The extra wait is limited to 30 seconds per client.

[Watch the GM controls](wiki/img/v14/gm-controls.webm) · [Compare the GM and player views](wiki/gallery.md#at-the-table)

Click **×** at the top of the slide to dismiss it early. With **End Transition for Everyone** enabled, the GM's button closes the slide for all viewers. **Allow Players to End Transition** lets each player dismiss their own slide. Set **Duration** to **0** to keep a slide open until someone dismisses it.

If you use **Hide for GM**, right-click the configured scene and choose **End Scene Transition**. You can also run this script macro as GM to end the slide for everyone.

```js
await game.modules.get("scene-transitions").api.end();
```

### Presets and playlists

Open **Transitions → Library**. Give a slide a name and choose **Save slide as preset**. This saves one slide immediately for the world. **Apply** copies its settings into the editor. **Add to list** adds a reference to the preset in the current scene's playlist. Use the arrows to reorder entries. A playlist replaces the single slide until you remove its last entry.

Use **Play preview** to check the sequence. The preview and GM controls show the current slide number and playlist length. Save the scene to keep it. Updating a preset affects any playlist using it. Standalone copies stay unchanged. **Recent transitions** shows the last 20 displays on this client during the current session.

<img src="wiki/img/v14/library.png" width="600" alt="Library with two presets queued and the first slide playing locally">

[Build and preview a playlist in WebM](wiki/img/v14/playlist.webm) · [View the GIF](wiki/img/v14/playlist.gif)

**Export JSON** downloads draft settings. **Import JSON** validates them, keeps basic text formatting and loads the draft for review. Review media paths before saving. Playlist entries and RollTables refer to IDs in the current world.

### Trigger from a region

Create a Region and add the **Play Transition** behavior. Choose a scene with a transition or leave the source empty to use the Region's scene. By default a token moving into the Region triggers the slide for everyone. You can select different events, target only the triggering user or disable the behavior after one use. The active GM runs it and the destination stays unchanged.

[See the Region behavior settings](wiki/img/v14/region.png)

### Choose what appears

- Select **Slow zoom**, **Pan** or **Blur to focus** and enable **Typewriter text** in **Playback**. Clients requesting reduced motion skip these effects.
- Insert `{{user.name}}` or `{{scene.name}}` in the text to personalize the slide for each viewer.
- For a transparent PNG over the map, enable **Show the scene behind the image** and set **Opacity** to **1** to preserve the image's own transparency.
- For a different tip or piece of lore each time, enter one choice per line in **Random text**. Use **Random image folder** to pick an image from a folder in User Data. The GM's client makes each choice once and sends the result to all viewers.
- With **Share Media** enabled, choose a fixed image or video and click **Open in Share Media** to select recipients in that module.

### Randomize a transition with a RollTable

Select a world RollTable next to **Play on scene open**. Click **Play preview** to try a roll before saving.

- Use the result's name for a caption and its image for a background. A result with no name can use its description. Missing fields keep the scene's own choices.
- For a complete alternative, drag a configured scene into the table as a document result. Its text, media, timing and appearance play over the original destination. The original audience settings apply. Linked scenes do not roll their own tables.
- Each play or preview uses the first result of one Foundry roll. Consecutive rolls can give the same result. Group playback shares that roll with everyone. The module leaves chat and the table's drawn flags untouched.

On a private visit, the viewer needs access to the table and any linked scene. When a result is unavailable, the module falls back to the scene's settings.

[Watch two previews in WebM](wiki/img/v14/rolltable.webm) · [View the GIF](wiki/img/v14/rolltable.gif)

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
