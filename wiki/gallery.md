# Scene Transitions in Foundry 14

These recordings use two world presets, **Moonkeep** and **Emberlight**. Each WebM has a smaller, looping GIF for quick viewing. All clips are silent.

| Demo        | Watch                                                             | What to look for                                                                                       |
| ----------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Player view | [WebM](img/v14/player-view.webm) · [GIF](img/v14/player-view.gif) | The title appears one character at a time as the view zooms in. The second slide pans along the coast. |
| GM controls | [WebM](img/v14/gm-controls.webm) · [GIF](img/v14/gm-controls.gif) | Pause, resume and skip to the next slide during playback.                                              |
| Playlist    | [WebM](img/v14/playlist.webm) · [GIF](img/v14/playlist.gif)       | Queue two presets and step through them in the scene sheet.                                            |
| RollTable   | [WebM](img/v14/rolltable.webm) · [GIF](img/v14/rolltable.gif)     | Select a table and preview two rolls. Each click uses Foundry's result, even if it repeats.            |

## At the table

The **Scene Transitions** button in the Scenes sidebar opens the GM launcher. Here the GM searched for “moon” and sent **Moonkeep Crossing** to the players. The controls above the results still work when the GM has no overlay.

<img src="img/v14/launcher.png" alt="GM launcher showing the audience, playlist controls and matching presets and scenes" width="430">

The two screenshots below show the same moment in a presentation sent to everyone. The GM paused on the first slide with **Show UI** and **Allow Players to End Transition** off. The player sees only the title card.

| GM                                                                                                  | Player                                                                                       |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [![GM controls with the resume button and slide counter](img/v14/gm-view.png)](img/v14/gm-view.png) | [![Player's full-screen view of Moonkeep](img/v14/player-view.png)](img/v14/player-view.png) |

## Scene configuration

Select a screenshot to open it at full resolution. The embedded preview uses the current draft. It stays local to the GM.

| Playback                                                                                 | Library                                                                                               |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [![Slow zoom, typewriter and canvas settings](img/v14/effects.png)](img/v14/effects.png) | [![Two presets queued and one playing in the scene editor](img/v14/library.png)](img/v14/library.png) |

## RollTables and Regions

On the left, **Coastal journeys** supplies a caption and background for this preview. On the right, a token moving into the Region triggers the **Moonkeep** transition for the triggering user. The token stays in the current scene.

| RollTable preview                                                                                          | Region behavior                                                                            |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [![Fire on the coast rolled in the Transitions tab](img/v14/table-preview.png)](img/v14/table-preview.png) | [![Play Transition configured for Token Moves In](img/v14/region.png)](img/v14/region.png) |

Captured in Chromium using Foundry VTT 14.371 with D&D 5e, in a local test world with No Canvas enabled. The editor recordings are cropped to the scene sheet.

[Setup and playback guide](../README.md#play-a-transition) · [API examples](api.md)
