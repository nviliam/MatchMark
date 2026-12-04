# MatchMark Architecture

## Overview

MatchMark is a local-first React + TypeScript SPA for tagging and reviewing football video. It has no backend: local files are played through browser Object URLs without uploading video. `VideoPlayer` coordinates analysis workflows; hooks own domain data, video resources and global analysis shortcuts.

This document expands the [README architecture summary](README.md#architecture) with current implementation boundaries.

## Design Goals

- Keep state near its owner, using React hooks and explicit callbacks. The current component tree does not require a global state library.
- Represent event variants explicitly and validate external data at runtime.
- Use browser-native file selection, media playback and dialogs.
- Support portable JSON backups without embedding video or transient UI state.
- Give each Object URL one cleanup owner and prepare risky operations before replacing existing work.

## High-Level Structure

```text
App (analysis visibility, persisted shortcut configuration)
└── VideoPlayer (workflow coordination)
    ├── useMatchSession
    ├── useVideoSource (active source)
    ├── useAnalysisShortcuts
    ├── useSessionRecovery → RecoveryStore → native IndexedDB
    ├── SessionRecoveryPrompt (startup gate)
    ├── VideoPicker
    │   ├── HowToUse → HowToUsePanel
    │   ├── SessionImport
    │   └── VideoReattachment → useVideoSource (candidate/probe)
    ├── EventButtons
    ├── EventForm / SavedEventSummary / DeleteEventConfirmation
    ├── EventsPanel → EventList
    ├── PlayersPanel
    ├── ShortcutsPanel
    ├── SessionPanel → SessionImport
    └── ReviewControls
```

These are conditional UI branches, not simultaneously visible screens. Shortcuts and Session have separate panels. Pure modules in `src/utils/` handle event construction, filtering, roster validation, session serialization/import and video comparison; `indexedDbRecovery.ts` contains the storage boundary. Configuration lives in `src/config/`.

## UI Language

`LanguageProvider` wraps App in `main.tsx` and owns only the `en | hu` UI preference. It loads `matchmark-language` from localStorage once, defaults to English without browser-language detection, persists only actual user changes and updates `document.documentElement.lang`. Storage errors are ignored without interrupting runtime language switching. It does not own session, video or autosave state.

`src/i18n/en.ts` defines the canonical flat key contract (`TranslationKey = keyof typeof en`). `hu.ts` must satisfy `Record<TranslationKey, string>`, so missing/extra keys and invalid key usage fail TypeScript checks. `translations.ts` supplies a small pure translator with `{name}` interpolation using string replacement, without HTML injection or an external dependency. Simple singular/plural keys cover the existing event-count actions. `useTranslation` exposes the provider value; there is no mutable global current language.

`EVENT_DEFINITIONS` stores typed `labelKey` metadata for events, fields and options. Display helpers accept a translator; their default remains pure English for diagnostic/domain callers. Validation rules and returned domain payloads do not depend on the language. Session import errors map stable error codes to translation keys at the UI boundary. Video/shortcut diagnostic strings remain canonical internally and are mapped for display; shortcut conflicts retain the stable event type until rendering. Visible errors therefore update with the language instead of storing translated UI text.

The EN | HU button group uses `aria-pressed` and is available only in the landing header while analysis is inactive. Analysis and Review inherit the selected language without rendering a switcher; returning to landing makes it available again. Labels, tooltips, alt text and status regions use the same language as visible copy. Dialog keys/effect dependencies and draft state do not depend on language, preserving modal, focus and editing workflows. Only translated controls wrap when necessary; no layout redesign or image changes were made.

Language never enters `MatchMarkSession`, match/video metadata or the recovery envelope. Event type/subtype/outcome/body-part values, IDs, JSON filenames, shortcut mappings and comparison logic stay unchanged. `VideoPlayer`'s canonical snapshot dependencies contain no language or translator, so a language change does not write IndexedDB. Recovery/JSON files can move between English and Hungarian interfaces unchanged. All six How to Use PNGs remain English-only, with translated descriptions and preview controls.

Tests cover dictionary parity, interpolation, provider storage failures and effect replay, HTML lang, representative EN/HU components, errors, open drafts/help previews, cross-language JSON roundtrips and language changes during playback/Review without autosave writes. The custom harness simulates context propagation; real keyboard/focus behavior and translated layouts still need manual browser verification.

## Core Domain Model

[MatchEvent](src/types/event.ts) is a discriminated union keyed by `type`. Saved events have an ID and timestamp plus variant-specific fields: Pass has subtype/outcome, Shot has outcome/body part, and Custom has a description. All variants require a numeric player reference except Custom, where it is optional.

The 15 types are Pass, Shot, Cross, Dribble, Ball Control, Ball Loss, Goal, Chance, Goalkeeper, Custom, Tackle, Interception, Clearance, Ball Recovery and Aerial Duel. Key Pass is a Pass subtype.

[EVENT_DEFINITIONS](src/config/eventDefinitions.ts) supplies stable type IDs, typed display-label keys, ordering, rail placement, player requirements and field options. Forms, event helpers and import validation use these definitions. `EventDetails` preserves the union's required fields while excluding saved-event identity.

## State Ownership

| Owner | Responsibility |
| --- | --- |
| [App](src/App.tsx) | Analysis visibility and shortcut configuration; loads/persists shortcuts through validated localStorage helpers. |
| [LanguageProvider](src/i18n/LanguageProvider.tsx) | UI language, translations, localStorage preference and HTML lang; independent of analysis persistence. |
| [useMatchSession](src/hooks/useMatchSession.ts) | Players and saved events in state; allocator counters, creation timestamp and match metadata in refs. Exposes validated CRUD, imported-session application, resets and snapshot inputs. |
| [useVideoSource](src/hooks/useVideoSource.ts) | Active/candidate files, URLs, metadata, readiness and expected imported video metadata. Owns allocation, detach, retry and resource cleanup. |
| [useSessionRecovery](src/hooks/useSessionRecovery.ts) | Bootstrap/recovery gate, validated candidate, autosave status and timestamp, ordered writes and explicit discard. No domain or video resource ownership. |
| [useAnalysisShortcuts](src/hooks/useAnalysisShortcuts.ts) | Event-tagging and Quick Seek listener lifecycle with independent enablement rules and input/modifier guards. |
| [VideoPlayer](src/components/VideoPlayer.tsx) | Video element ref, event draft/edit identity, filters, Review index, overlay/delete state, Exit/Resume position, errors, focus and import/export/reattach coordination. |
| Child components | Local form fields, shortcut capture, import confirmation and candidate-probe presentation state. |

`useMatchSession` accepts already validated imported sessions; it does not read files or validate arbitrary JSON. `VideoPicker` forwards callbacks and displays workflow data without owning session or video lifecycle logic.

## Video Lifecycle

Normal selection follows:

```text
File → format validation → createObjectURL → session/workflow reset
     → active source → <video> metadata ready → analysis
```

URL creation happens before the reset callback. A successful normal replacement clears event history, resets the event allocator and session metadata, and retains the roster and player allocator.

Reattachment has a separate path:

```text
candidate File → probe URL → hidden <video> metadata
              → comparison → explicit acceptance → new active URL
```

`VideoReattachment` uses its own `useVideoSource` instance. Acceptance asks the workspace instance to create an independent active URL for the same file; the probe URL is not transferred. The probe unmounts after successful activation and its hook releases its resources. Cancel, Choose another video and candidate replacement discard the probe. Stale probe callbacks are guarded by candidate URL identity.

Each hook instance tracks its allocations in an owned URL set. A post-render effect revokes URLs no longer referenced by its active or candidate state, including superseded batched allocations. Unmount revokes the remaining set. Import detaches the active source and retains expected metadata for reattachment. `VideoPlayer` does not revoke hook-owned URLs.

`compareVideoMetadata` remains a pure utility: filename/size equality, a 0.5-second duration tolerance and an event-timestamp sanity check produce match/mismatch/unknown results. A warning requires explicit acceptance; the comparison cannot prove file identity.

## Session Persistence

```text
runtime domain data → createSessionSnapshot → JSON download
later: file read → parse/validate → confirmation → apply domain data
     → detach current video → manual reattachment → continue analysis
```

The confirmed import handler detaches video and applies domain data in one synchronous workflow, then clears transient UI state.

[Session schema v1](src/types/session.ts) contains creation/export timestamps, match metadata, video filename/size/duration, players, saved events and both next-ID counters. It excludes video bytes, Object URLs, drafts, playback position, filters and shortcut settings.

[createSessionSnapshot](src/utils/session.ts) is a pure helper used by both JSON export and local recovery. Downloading uses a separate temporary JSON Blob URL owned by `downloadSession`, released after a delay to allow download consumption. Shortcut preferences remain in localStorage.

### IndexedDB recovery boundary

[indexedDbRecovery.ts](src/utils/indexedDbRecovery.ts) exposes `RecoveryStore.load/save/clear` and a native IndexedDB adapter without added dependencies. Database **MatchMark**, database version **1**, object store **recovery**, key **current-session** contain one record:

```ts
{ storageVersion: 1, savedAt: string, session: MatchMarkSession }
```

`storageVersion` versions the recovery envelope, separately from domain `session.schemaVersion`, which remains **1**. The envelope validates its ISO `savedAt` and delegates the entire session to the existing `validateSession`, including historical player references and allocator constraints. Unknown properties are discarded. No second domain schema or validator exists.

The adapter opens/closes per operation, creates the object store on upgrade, resolves writes only on transaction completion and rejects open/blocked/request/transaction/abort failures. Version changes close the connection and reject an in-flight operation; late connections after a failed open are closed. UI/domain code never uses transactions directly.

### Bootstrap and write ordering

```text
checking (autosave blocked)
  → no record → resolved
  → valid record → Recover session / Start fresh
  → invalid record → recovery error / explicit discard
  → storage failure → unavailable (normal app remains usable)
Recover → existing confirmed-import application → waiting for reattach → resolved
Start fresh → inline confirmation → ordered clear completes → resolved
clear failure → unavailable (no subsequent autosave overwrites the uncleared record)
```

Initial empty state cannot write during checking or a pending decision. A fresh landing has neither a session creation time nor session video metadata, so its snapshot is `null` and never creates recovery. Selecting a valid new video, importing or recovering establishes a recoverable session, even before reattachment or with no events.

`VideoPlayer` memoizes a canonical `MatchMarkSession` from committed events/players, allocator values, creation/match metadata and scalar video metadata. The source hook keeps `sessionVideo` separate from disposable resources, retaining metadata when normal playback failure clears event history. Only accepted reattachment changes it; candidate probes cannot write recovery.

`useSessionRecovery` saves after persistent content changes, without a debounce or unload handler. Drafts, unsaved edits, filters, Review, panels, focus, playback and Exit/Resume UI state do not trigger writes. Autosave never commits an event: Save / Ctrl+Enter / Cmd+Enter remain the only event-save actions. Normal video selection still allocates its Object URL before resetting session data; preparation failure leaves runtime and recovery untouched. Confirmed JSON import becomes the current recovery copy; invalid/cancelled imports do not change it.

`orderRecoveryStore` shares a Promise queue for load/save/clear, including across effect replay/remounts of the same store. Save B starts after A completes; clear cannot be overtaken by an older queued save. Revision checks prevent stale completions from reporting Saved for newer work. Lifecycle generations ignore UI updates after cleanup. A storage error disables further autosave scheduling for that mount without interrupting analysis, JSON import/export or reattachment.

Recovery `savedAt` is the autosave status timestamp. The unchanged schema also requires `exportedAt`: recovery snapshots set it when persistent content changes, solely for schema compatibility. A manual JSON download sets `exportedAt` to that export's time. Neither timestamp is an effect dependency, so status/UI rerenders cannot create a save loop.

### Recovery UX and limits

The startup prompt is a named native modal, focuses Recover session (or the invalid-record action), and prevents Escape from deleting data or dismissing the decision. Start fresh requires inline confirmation with initial focus on Keep recovery. After resolution, focus moves to the landing/reattachment section. SessionPanel announces Saving / Saved locally and failures through a polite status region, without toasts or timers.

The video File, Blob, binary, filesystem path and Object URL are never persisted. Recovery uses the same manual reattachment, metadata comparison and mismatch acceptance as JSON import. JSON export remains the portable manual backup; IndexedDB offers convenient same-browser/profile/origin recovery and can be evicted. There is no multi-session library or cloud sync. Concurrent tabs follow **last writer wins** without cross-tab coordination. An abrupt close before an asynchronous write commits can lose the latest change; this is not permanent archive storage.

## Import Validation Boundary

TypeScript types cannot establish the shape of external JSON. [readSessionFile / parseSession / validateSession](src/utils/sessionImport.ts) handle file errors, parsing and runtime validation before data reaches the domain hook.

The validator rejects unsupported `schemaVersion`, invalid metadata/dates, malformed player/event records, duplicate or invalid IDs, missing required player fields, invalid event details and allocator conflicts. It reconstructs known fields into a fresh session object: unknown extra properties are ignored rather than merged into runtime state.

Historical numeric `playerId` values may reference deleted players outside the current roster. They remain unchanged and display as `Unknown player`. This does not permit invalid IDs or omission of a required player reference.

## Event and Player ID Strategy

Allocator refs advance on successful creation, independently of array length. Deletion does not recycle IDs; event editing preserves ID/timestamp without consuming another ID. Imported sessions restore `nextPlayerId` and `nextEventId`.

Validation requires `nextEventId` to exceed every saved event ID. `nextPlayerId` must exceed both roster IDs and historical event player references. For roster IDs 1/2 and historical player ID 4, next player ID 3 is invalid and 5 is valid. This prevents a new player inheriting a deleted player's events.

The scope is the current analysis: a new normal video explicitly resets event IDs to 1. The roster and its allocator survive that reset.

## Keyboard Interaction

Event shortcuts use configurable key mappings. Quick Seek uses physical `Digit2`/`Digit3`/`Digit4` codes for 1.2/1.5/2-second forward jumps, Shift for backward jumps, clamped to media bounds. Both listeners ignore typing/contenteditable targets, repeat, composition, consumed events and Ctrl/Alt/Meta combinations.

Event tagging is disabled during drafts, overlays and Review. Quick Seek remains available while an active video is ready, including those states, subject to the guards. Settings captures assignment keys in the capture phase before analysis listeners; Escape cancels capture first and Tab remains navigation.

Escape workflow handling stays in `VideoPlayer`: draft/delete cancellation, then Review exit, then the open panel. Import/help dialogs isolate their own keyboard handling. `EventForm` owns Ctrl+Enter / Cmd+Enter save handling.

## Review Flow

`getFilteredEvents` derives a timestamp-sorted list from event-type/player filters without mutating saved data. Review owns an index into that same list, not a separate event model:

```text
filtered events → Review index 0 → seek with lead-in → Previous / Next
```

Seeking uses a three-second lead-in clamped at zero; ordinary Events-panel clicks seek to the exact timestamp. Navigation stops at list boundaries. Invalid indices or unavailable workflows exit Review safely. Review disables mutations and panels; exiting returns focus to the video.

## Error Handling and Atomicity

- Invalid imports and cancelled confirmations leave the existing analysis untouched. Request tokens ignore obsolete reads and completions after import UI unmount.
- Failed normal URL allocation returns an error before any reset or active-source replacement; the old URL remains owned and usable.
- Failed reattachment allocation preserves imported domain data. Preparing another probe discards the old candidate first; probe failure preserves the session and active source, but not the previous candidate.
- Cancelling a file picker without a selected file does not activate or reset anything. Choose another explicitly discards the candidate before opening its picker.
- Export failures report an error without mutating analysis data.

These protections cover preparation failures, not a general transaction system. A later normal-video playback error clears event history under the existing policy. A restored-video playback error instead preserves imported data and restores reattachment metadata for retry.

## Accessibility

Import confirmation and help use named native modal dialogs. Import initially focuses Cancel and returns focus to its launcher on cancellation; panels and analysis workflows have explicit focus-return targets. Player/text validation uses field-linked ARIA descriptions, and status/live regions announce saving, reading and shortcut feedback. These implementation measures do not establish full WCAG compliance.

## Testing Strategy

The Node.js test runner covers pure utilities and domain/hook operations, session roundtrips and invalid inputs, sparse/historical IDs, video lifecycle/error paths, shortcut guards/capture priority, Review and accessibility markup/handlers. Examples include [session import](tests/sessionImport.test.mjs), [video source](tests/videoSource.test.mjs), [analysis shortcuts](tests/analysisShortcuts.test.mjs) and [accessibility](tests/accessibility.test.mjs) tests.

The [custom harness](tests/helpers/componentHarness.mjs) simulates hooks, effects, handlers and media; it does not render a browser DOM. It cannot establish native dialog focus containment, real Tab order, screen-reader announcements, codec playback or responsive appearance. Those need browser verification. Standard checks are `npm test`, `npm run lint` and `npm run build`; the build includes TypeScript checking.

Recovery tests separate envelope/queue orchestration with an in-memory `RecoveryStore`, adapter transaction-event tests, and workspace integration through the harness. They do not prove actual IndexedDB durability, quota/eviction behavior or native startup dialog focus. Manual checks still required: fresh landing/reload without a spurious recovery, committed CRUD → reload → Recover → original video reattachment, Start fresh/Keep recovery, invalid-record discard, failed storage with JSON backup, mismatch/Choose another, Tab/Escape, and narrow viewports. `session.png needs to be recaptured manually` with the Session panel's new Autosave block (Saved locally time above Export/Import); no image asset was changed.

## Current Architectural Limitations

- Local recovery is a single same-browser/profile/origin slot, subject to eviction and last writer wins between tabs; no backend, accounts or cloud sync.
- Imported sessions require manual video reattachment; metadata matching is heuristic, not cryptographic identity.
- No true browser E2E suite; focus, media and visual integration need manual checks.
- `VideoPlayer` still coordinates playback, Review, drafts, overlays and focus. The extracted hooks narrow ownership without removing that remaining UI coupling.
