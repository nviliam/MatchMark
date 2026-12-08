# How to Use screenshot requirements

The six existing local PNGs are imported by `screenshots.ts`. Phase D changes no images and generates none. The guide keeps their current imports; alt text describes the existing image rather than pretending it already shows the new UI. Screenshots remain English-only; surrounding text and preview controls are localized.

| Asset | Required manual action | Required content |
| --- | --- | --- |
| `load-video.png` | Recapture before public beta | Full landing: New analysis, Load analysis, EN/HU switcher, How to Use. Prefer no recovery card; capture recovery separately. |
| `session.png` | Recapture before public beta | Active Analysis panel: Analysis, Autosave status, Export analysis. No import control. |
| `tag-events.png` | Review for label consistency | Video and event rails with event-specific details. |
| `assign-details.png` | Review for label consistency | Player selection and event details. |
| `review-events.png` | Retain, verify visually | Events filters, saved events and Review launcher; this is not active Review. |
| `players.png` | Retain, verify visually | Add player form, roster, Edit/Delete. |

Recommended additional captures (not created or imported yet):

- `recovery.png`: Latest autosaved analysis, saved time, video filename, Continue and Discard on the landing. Use a valid committed autosave; exclude private filenames.
- `exit-analysis.png`: Exit analysis dialog with Export and exit, Exit without exporting and Cancel. A draft-warning variant is optional.

Capture the actual app manually with a local sample video and nonprivate analysis data. Do not generate mockups. Keep filenames/case consistent. Replace existing files only after review; update their EN/HU alt text at the same time. The old session image still depicts historical export/import controls, so its current alt text remains literal until replacement.

Add new assets to the manifest and guide only once the files exist. The partial manifest deliberately supports missing-image slots. Never import a nonexistent recovery or Exit PNG.

Manual visual checks: desktop two-column help, narrow (~375px) stacked layout, HU long labels, internal dialog scrolling, readable screenshots without stretching. Expand each thumbnail with mouse, Enter and Space. Check native Tab/Shift+Tab containment, Close/Escape closing only the image preview, focus returning to the same thumbnail, then Escape closing help and returning focus to How to Use. Preview Close must remain reachable on mobile.
