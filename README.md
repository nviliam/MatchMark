# MatchMark

A local-first football video tagging and review tool for youth coaches, smaller clubs, analysts and scouts. Built with React and TypeScript.

[Run locally](#running-locally) · [Screenshots](#screenshots) · [Architecture](#architecture)

## Overview

MatchMark helps you mark football events while watching a local match video, assign players and revisit relevant moments. It runs in the browser without an account or backend. Analysis can be exported as JSON and resumed later by importing the session and reattaching the video.

## Why I built it

After more than a decade working in football scouting and video analysis, I wanted to build a straightforward tool for the everyday work of coaches and analysts at smaller clubs. The focus is quick tagging, useful review and keeping video files on the user's device.

## Key Features

- **Local video analysis:** load MP4/WebM files with native playback controls. Exit offers a portable JSON backup, then returns directly to the landing; Continue restores committed data through local recovery.
- **Structured tagging:** 15 event types with relevant subtypes, outcomes, body parts or a Custom description. Save explicitly, then edit or delete the latest saved event.
- **Player management:** add, edit and delete roster entries; assign players to events. Historical events survive player deletion.
- **Keyboard controls:** configurable event shortcuts, saved in localStorage; Quick Seek moves by 1.2, 1.5 or 2 seconds using physical `2`/`3`/`4` keys. Hold Shift to move backward. Ctrl+Enter / Cmd+Enter saves a completed event form.
- **Filtering and Review:** combine event-type and player filters, seek to exact event timestamps, or use Previous/Next in Review with a three-second lead-in.
- **Portable sessions:** versioned JSON export/import, runtime validation and video reattachment with filename, size and duration comparison plus mismatch warnings.
- **Automatic local recovery:** IndexedDB keeps one recovery copy of committed analysis data. The landing offers Continue for a valid saved analysis; no startup modal blocks the app.
- **English / Hungarian UI:** an EN | HU switcher changes the interface immediately. English is the default; the choice is stored locally, separately from session data.
- **Accessibility:** native help/discard dialogs, explicit focus transitions, named controls and field-linked validation messages.

**Event types:** Pass, Shot, Cross, Dribble, Ball Control, Ball Loss, Goal, Chance, Goalkeeper, Custom, Tackle, Interception, Clearance, Ball Recovery and Aerial Duel.

All types require a player except Custom, which allows an unassigned note. Event fields and labels come from [central event definitions](src/config/eventDefinitions.ts).

## Analysis Workflow

- **New analysis:** choose New analysis → local video → analysis opens.
- **Load analysis:** choose Load analysis → JSON → original video → analysis opens automatically when the video matches. A mismatch offers Choose another video or Use this video anyway.
- **Recovery:** Latest autosaved analysis → Continue → original video → analysis. The landing card shows the saved time and video filename. Discard requires confirmation.
- **Exit:** Export and exit, Exit without exporting, or Cancel. Confirmed Exit settles pending autosave and returns directly to landing; Cancel keeps unfinished events. Confirmed Exit discards unfinished events and keeps local recovery. If local saving fails, leaving without JSON requires explicit Exit anyway acceptance.

The active **Save** panel (**Mentés** in Hungarian) contains **Autosave** status and **Export analysis**. Loading JSON is available only on the landing. JSON contains committed events, players, video metadata and ID allocators, never video bytes. Metadata comparison is a matching hint, not proof of identity.

Recovery is local to the same browser, profile and site. It contains committed analysis data and metadata, never the video, drafts, unsaved edits or playback position. Select the original video again to continue. Browser storage may be cleared or evicted; JSON is the portable backup.

JSON selection and recovery Continue stage a candidate. Domain state and recovery remain unchanged until video preparation and final acceptance succeed. Native file-picker cancellation keeps the candidate retryable; the on-screen Cancel returns to landing. Invalid recovery pauses autosave until explicit discard. If storage is unavailable, analysis and JSON export/load remain usable.

See the [screenshot recapture requirements](src/assets/how-to-use/README.md) before publishing updated onboarding images.

## Interface Language

Use **EN | HU** in the landing header before loading a video, or when returning to the landing view. Analysis and Review use the selected language without showing the switcher. English is used until you explicitly select Hungarian; browser language is not detected. The `matchmark-language` localStorage preference falls back to English if missing, invalid or unreadable.

Event IDs, outcomes, subtypes, player names and user-entered descriptions are not translated. JSON export/import and IndexedDB recovery remain language-independent; changing language does not trigger a session autosave. The How to Use screenshots remain English-only; their surrounding text, alt descriptions and image-preview controls follow the selected language.

## Tech Stack

| Area | Technology |
| --- | --- |
| UI | React 19, TypeScript 6 in strict mode |
| Tooling | Vite 8, Oxlint |
| Styling | Plain CSS, custom properties and responsive media queries |
| Browser APIs | File API, HTML video, Blob/Object URLs, native dialog, localStorage, IndexedDB |
| Tests | Node.js built-in test runner and a custom component-handler harness |

No backend, server database or external state-management library is required.

## Architecture

[VideoPlayer](src/components/VideoPlayer.tsx) coordinates the workflow and connects focused hooks to presentation components:

| Boundary | Responsibility |
| --- | --- |
| [useMatchSession](src/hooks/useMatchSession.ts) | Events, roster, CRUD, monotonic ID allocation and imported domain data |
| [useVideoSource](src/hooks/useVideoSource.ts) | Local files, active/probe Object URL ownership, metadata and cleanup |
| [useAnalysisShortcuts](src/hooks/useAnalysisShortcuts.ts) | Global event-tagging and Quick Seek listeners with separate enablement rules |
| [useSessionRecovery](src/hooks/useSessionRecovery.ts) | Recovery bootstrap, explicit user decision and ordered autosave through an isolated storage adapter |
| [Components](src/components/) | VideoPicker, event forms, panels and Review controls |
| [Pure utilities](src/utils/) | Validation, filtering, session snapshots/serialization and video comparison |

The event model is a TypeScript discriminated union. Runtime import validation checks external JSON independently of compile-time types. Deleted IDs are not recycled; imported allocators also account for historical player references.

Styles are split between app/workspace layout in `App.css`, global foundations in `index.css` and [feature stylesheets](src/styles/).

## Testing and Code Quality

Automated tests cover domain operations, event payloads, filtering, shortcut guards, session roundtrips, invalid imports, allocator conflicts, Object URL cleanup and failure paths. Accessibility tests check markup and handlers.

```sh
npm test
npm run lint
npm run build
```

The build includes TypeScript checking. Component tests simulate hooks and media rather than rendering a browser DOM; native dialog focus containment, Tab order, screen-reader announcements and responsive visuals still require browser checks.

## Privacy and Local-First Design

The selected video stays on your device. MatchMark plays it through a browser Object URL and does not upload it to a backend. Session JSON stores analysis data and video metadata, not video bytes or reusable blob URLs.

Event-shortcut settings persist in localStorage; committed sessions autosave to IndexedDB in the same browser, profile and origin. The video itself, File/Blob objects, paths and Object URLs are never stored. Browser storage can be cleared or evicted and is not an archive; keep JSON exports as portable backups. There is no backend or cloud sync.

## Screenshots

Annotated screenshots from the in-app guide:

**Tagging workspace and event-specific details**

![MatchMark tagging workspace with event rails and Pass subtype options](src/assets/how-to-use/tag-events.png)

**Events panel: filtering, saved timestamps and the entry point to Review**

![MatchMark Events panel with event-type and player filters, saved events and the Review events button](src/assets/how-to-use/review-events.png)

## Running Locally

Use Node.js 24 and npm, a modern browser, and a local match video. MP4 with H.264 is recommended; codec support depends on the browser.

```sh
git clone https://github.com/nviliam/MatchMark.git
cd MatchMark
npm install
npm run dev
```

Open the local URL printed by Vite and select your video. On PowerShell, use `npm.cmd` if script policy blocks `npm.ps1`.

## Current Limitations

- Local recovery is one current session, not a saved-analysis library. Concurrent tabs use last writer wins; saving is asynchronous, so the latest change may be lost if the page closes before its write completes. Drafts and playback position are not persisted.
- No accounts, backend or cloud sync. Imported sessions require manual video reattachment, and metadata matching is not cryptographic verification.
- Selecting another video through the normal picker starts fresh event history while retaining the roster.
- No rendered video clips, statistics dashboard or automatic event detection.

## Roadmap

Planned directions from [development ideas](docs/IDEAS.md):

- Full manual browser smoke test of landing, load, recovery, Exit and IndexedDB persistence.
- Manual browser verification of EN/HU labels, keyboard access and narrow layouts.
- Production Vercel verification, Nagykeró landing page and introductory/how-to article.
- A library of saved analyses.
- Event/player/outcome summaries and CSV export.
- Review shortcuts and configurable lead-in time.

## Author

Built by **Viliam Nagy**, drawing on more than a decade of football scouting and video-analysis experience.

[GitHub](https://github.com/nviliam)
