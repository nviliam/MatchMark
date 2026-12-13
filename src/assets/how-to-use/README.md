# How to Use screenshot audit

The guide has six short chapters: Load a video, Add players, Tag events, Review events, Quick Seek, Save and continue later. Only the player, tagging and review chapters need images. The existing ExpandableScreenshot thumbnail/native-dialog preview and its focus/Close/Escape behavior remain unchanged.

| Asset | Guide usage | Manual capture requirement |
| --- | --- | --- |
| `players.png` | Retained for Add players: form, roster, Edit/Delete are still relevant. | Recapture before release to replace the old Session menu with Save. |
| `tag-events.png` | Retained for Tag events: highlighted event rails still explain tagging. | Recapture before release with Save in the navigation. Prefer also showing the player/details form in the same capture. |
| `review-events.png` | Retained for Review events: filters, saved events and the Review launcher remain useful. This is not active Review mode. | Recapture before release with Save in the navigation. |
| `load-video.png` | Removed from the manifest and guide; old landing is misleading. Text is sufficient for loading. | Optional replacement: current New analysis / Load analysis landing, EN/HU and How to Use. |
| `assign-details.png` | No longer needed as a separate guide image/chapter. The tagging chapter explains player/details selection. | No separate replacement required. |
| `session.png` | Removed from the manifest and guide; old export/import controls no longer match the UI. | Optional replacement: current Save panel, Autosave status and Export analysis, with no load/import control. |

The three retained assets were visually inspected: their highlighted subject remains useful, but all still show the historical Session navigation label. Their current alt text describes the actual subject; do not claim that the images already show Save.

Other optional future captures: a current landing card with Latest autosaved analysis / Legutóbbi automatikus mentés, saved time, filename, Continue and Discard; or an active Review view. Add them only if they explain more than the short text. Quick Seek does not need its own screenshot. The guide deliberately has no empty image slots for text-only chapters.

No PNG was edited, generated or deleted. Unused legacy files remain on disk but are not imported into the guide build. No nonexistent assets are imported. Capture the actual application manually using nonprivate sample data. Add a new image to the manifest and guide only once its file exists; update EN/HU alt text at the same time. Images remain English-only; surrounding copy and preview controls are localized.

Manual release checks: desktop two-column illustrated chapters, narrow (~375px) stacked layout, long HU labels, internal dialog scrolling, readable images without stretching. Open all three thumbnails with mouse, Enter and Space; verify native Tab/Shift+Tab containment. Close/Escape should close only the preview and return focus to its thumbnail. A subsequent Escape closes help and returns focus to How to Use.
