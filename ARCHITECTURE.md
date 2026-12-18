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
    ├── useAnalysisLifecycle (staged candidates and single-use final commit)
    ├── LandingRecoveryCard (non-blocking recovery; explicit discard dialog)
    ├── VideoPicker
    │   ├── HowToUse → HowToUsePanel
    │   └── SessionImport (landing-only file read/validation)
    ├── VideoReattachment → useVideoSource (shared import/recovery probe)
    ├── EventButtons
    ├── EventForm / SavedEventSummary / DeleteEventConfirmation
    ├── EventsPanel → EventList
    ├── PlayersPanel
    ├── ShortcutsPanel
    ├── SessionPanel (autosave status + export)
    └── ReviewControls
```

These are conditional UI branches, not simultaneously visible screens. Shortcuts and Session have separate panels. Pure modules in `src/utils/` handle event construction, filtering, roster validation, session serialization/import and video comparison; `indexedDbRecovery.ts` contains the storage boundary. Configuration lives in `src/config/`.

## UI Language

`LanguageProvider` wraps App in `main.tsx` and owns only the `en | hu` UI preference. It loads `matchmark-language` from localStorage once, defaults to English without browser-language detection, persists only actual user changes and updates `document.documentElement.lang`. Storage errors are ignored without interrupting runtime language switching. It does not own session, video or autosave state.

`src/i18n/en.ts` defines the canonical flat key contract (`TranslationKey = keyof typeof en`). `hu.ts` must satisfy `Record<TranslationKey, string>`, so missing/extra keys and invalid key usage fail TypeScript checks. `translations.ts` supplies a small pure translator with `{name}` interpolation using string replacement, without HTML injection or an external dependency. Simple singular/plural keys cover the existing event-count actions. `useTranslation` exposes the provider value; there is no mutable global current language.

`EVENT_DEFINITIONS` stores typed `labelKey` metadata for events, fields and options. Display helpers accept a translator; their default remains pure English for diagnostic/domain callers. Validation rules and returned domain payloads do not depend on the language. Session import retains stable error codes internally and shows one short localized load/retry message. Video/shortcut diagnostic strings remain canonical internally and are mapped for display; shortcut conflicts retain the stable event type until rendering. Visible errors therefore update with the language instead of storing translated UI text.

The EN | HU button group uses `aria-pressed` and is available only in the landing header while analysis is inactive. Analysis and Review inherit the selected language without rendering a switcher; returning to landing makes it available again. Labels, tooltips, alt text and status regions use the same language as visible copy. Dialog keys/effect dependencies and draft state do not depend on language, preserving modal, focus and editing workflows. Only translated controls wrap when necessary; no layout redesign or image changes were made.

Language never enters `MatchMarkSession`, match/video metadata or the recovery envelope. Event type/subtype/outcome/body-part values, IDs, JSON filenames, shortcut mappings and comparison logic stay unchanged. `VideoPlayer`'s canonical snapshot dependencies contain no language or translator, so a language change does not write IndexedDB. Recovery/JSON files can move between English and Hungarian interfaces unchanged. The three retained How to Use PNGs remain English-only, with translated descriptions and preview controls. The six-chapter guide uses screenshots only for player setup, tagging and event review; legacy landing/details/save assets remain on disk without imports. The active menu/panel label is Save / Mentés; internal SessionPanel naming and behavior remain unchanged.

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
| [useVideoSource](src/hooks/useVideoSource.ts) | Active/candidate files, URLs, metadata, readiness and accepted restoration metadata. Owns allocation, detach, retry and resource cleanup. |
| [useSessionRecovery](src/hooks/useSessionRecovery.ts) | Background bootstrap, separate write permission, last successfully persisted/validated recovery, autosave status, ordered writes, awaitable latest-snapshot settling, teardown suspension and explicit discard. No domain or video resource ownership. |
| [useAnalysisLifecycle](src/hooks/useAnalysisLifecycle.ts) | Runtime-only new/recovery/import candidate identity, cancellation, stale-callback guard and single-use finalization. No validation, video ownership or persistence. |
| [useAnalysisShortcuts](src/hooks/useAnalysisShortcuts.ts) | Event-tagging and Quick Seek listener lifecycle with independent enablement rules and input/modifier guards. |
| [VideoPlayer](src/components/VideoPlayer.tsx) | Video element ref, event draft/edit identity, filters, Review index, overlay/delete state, Exit dialog/export/teardown, errors, focus and import/export/reattach coordination. |
| Child components | Local form fields, shortcut capture, JSON read/error state and candidate-probe presentation state. |

`useMatchSession` accepts already validated imported sessions; it does not read files or validate arbitrary JSON. `VideoPicker` forwards callbacks and displays workflow data without owning session or video lifecycle logic.

## Analysis Lifecycle

Landing offers three entry actions: New analysis, Load analysis, and Continue on Latest autosaved analysis. Load is never available inside an active analysis.

`candidate → preparation → validation → final commit` is the transition contract. Staging, probing, validation failure and cancellation do not partially change domain state, the persisted recovery copy or autosave permission. Final commit follows successful active URL allocation. Autosave replaces the previous record only after its ordered transaction succeeds; runtime commit and durable persistence are separate boundaries.

The coordinator's candidate, stage, cancel, isCurrent and commit API all have runtime consumers. Candidate sources, generation tokens and the finalizing reentrancy guard are required for cancellation, stale callbacks and single-use commit. VideoPlayer retains ownership of coordination, Exit attempt guards, focus transitions and source teardown; no additional hook split is needed.

## Video Lifecycle

Normal selection follows:

```text
File → format validation → candidate/probe URL → hidden <video> metadata ready
     → independent active URL allocated → final commit → session/workflow reset + analysis
```

Candidate preparation leaves the current domain, active video, draft and recovery untouched. Only finite nonnegative metadata readiness plus successful active URL allocation reaches final commit. A successful normal replacement clears event history, resets the event allocator and session metadata, and retains the roster and player allocator. Candidate cancellation, metadata/URL errors and stale callbacks cannot reset the analysis. The probe and active URL remain separately owned by `useVideoSource`; no URL ownership is transferred.

Import and recovery share this video preparation path:

```text
candidate File → probe URL → hidden <video> metadata
              → comparison → match: automatic finalization
                           → mismatch: Choose another / Use this video anyway
              → independent active URL allocated → final commit → domain + video + analysis
```

`VideoReattachment` uses its own `useVideoSource` instance. Acceptance asks the workspace instance to create an independent active URL for the same file; the probe URL is not transferred. The probe unmounts after successful activation and its hook releases its resources. Cancel, Choose another video and candidate replacement discard the probe. Stale probe callbacks are guarded by candidate URL identity.

Each hook instance tracks its allocations in an owned URL set. A post-render effect revokes URLs no longer referenced by its active or candidate state, including superseded batched allocations. Unmount revokes the remaining set. JSON staging preserves the current active source; final commit replaces it only after successful preparation. `VideoPlayer` does not revoke hook-owned URLs.

`compareVideoMetadata` remains a pure utility: filename/size equality, a 0.5-second duration tolerance and an event-timestamp sanity check produce match/mismatch/unknown results. A warning requires explicit acceptance; the comparison cannot prove file identity.

## Session Persistence

```text
runtime domain data → createSessionSnapshot → JSON download
landing Load analysis → file read → parse/validate → staged import candidate
     → Select video → probe/compare → automatic match / explicit mismatch acceptance
     → allocate active URL → single final commit → apply domain data + video + analysis
```

`SessionImport` is a small landing-only file boundary using the existing `readSessionFile`, `parseSession` and `validateSession`. Valid JSON stages `{ source: "import", session }` in `useAnalysisLifecycle`. It does not apply domain data, detach the runtime source, clear recovery or authorize autosave. The active Session panel has no import component or callback. There is no JSON confirmation, imported summary card, detailed comparison panel or matching-video Continue button.

After validation the UI offers a simple Select video / Cancel step. It never opens a second file picker from the asynchronous read callback. Closing the native video picker keeps the staged JSON retryable; explicit Cancel clears it, releases temporary resources and returns to landing without changing runtime data or recovery. Choose another video discards only the probe and preserves the staged session. Native JSON picker cancellation changes nothing. Read/validation failures retain structured codes and show a short localized retry message, never raw exceptions.

JSON request counters reject obsolete A/B read results and completions after unmount. Beginning new-video preparation unmounts the JSON boundary so a pending read cannot replace the new candidate. Probe URL identity rejects stale video callbacks, while the lifecycle token and synchronous commit guard make domain application single-use. The final callback applies domain data, clears transient workflow state, activates the prepared video and grants autosave permission only after independent active URL allocation succeeds.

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
checking (landing available, writes blocked)
  → no record → resolved (no recovery card)
  → valid record → landing recovery card: Continue / Discard
  → invalid record → inline notice / explicit discard (autosave paused)
  → storage failure → unavailable (normal app remains usable)
Continue → staged recovery → Select video → probe/compare → automatic match / explicit mismatch acceptance
         → active URL allocation → single final commit → domain + video + write permission
Discard → native confirmation → ordered clear completes → card removed
clear failure → unavailable (no subsequent autosave overwrites the uncleared record)
```

UI availability and autosave permission are independent. `useSessionRecovery.commit()` authorizes a completed runtime transition; rendering the landing or staging recovery does not. Checking always blocks writes, and an invalid record remains protected until explicit discard, even if a new analysis is already usable. Late bootstrap results only update recovery discovery; they never apply a session or change the current candidate. A committed new analysis waits for discovery before its first write. A fresh landing has a `null` snapshot and never creates recovery. A successfully prepared zero-event analysis is valid committed content.

Recovery Continue stages the already validated session in `useAnalysisLifecycle` without calling `applyImportedSession`, resetting current data or writing storage. Recovery and import use the same `VideoReattachment` and `finalizeRestoration` path. Accepted metadata is checked again at the coordinator boundary; mismatch requires explicit acceptance, while unknown metadata alone is not a warning. A match commits automatically without an additional Continue. After active URL allocation succeeds, one guarded callback applies the complete domain session and video metadata, opens analysis and grants write permission. Tokens are invalidated on replacement, cancellation and unmount; synchronous finalization guards prevent replay/reentrancy from applying twice. Explicit Cancel leaves the original record available and releases temporary resources; native picker cancellation keeps the candidate retryable. Source/token/preparation state never enters JSON or IndexedDB.

All three candidate sources are active: `new` prepares a new local video; `import` stages validated JSON; `recovery` stages a validated local record. The obsolete startup recovery component and its private translations/tests have been removed. Discard and Exit retain shared `analysis-confirmation` dialog styling. New-analysis reset/roster policy is unchanged.

`VideoPlayer` memoizes a canonical `MatchMarkSession` from committed events/players, allocator values, creation/match metadata and scalar video metadata. The source hook keeps `sessionVideo` separate from disposable resources, retaining metadata when normal playback failure clears event history. Only accepted reattachment changes it; candidate probes cannot write recovery.

`useSessionRecovery` saves after authorized persistent content changes, without a debounce or unload handler. Drafts, unsaved edits, filters, Review, panels, focus, playback and Exit dialog UI state do not trigger writes. Autosave never commits an event: Save / Ctrl+Enter / Cmd+Enter remain the only event-save actions. JSON selection, candidate staging, unaccepted mismatch, cancellation and preparation errors do not change the canonical snapshot or authorize writes. Only final commit does; the old recovery remains until the ordered save transaction succeeds, without an early clear. Invalid recovery protection takes precedence over that authorization.

`orderRecoveryStore` shares a Promise queue for load/save/clear, including across effect replay/remounts of the same store. Save B starts after A completes; clear cannot be overtaken by an older queued save. Revision checks prevent stale completions from reporting Saved for newer work. Lifecycle generations ignore UI updates after cleanup. A storage error disables further autosave scheduling for that mount without interrupting analysis, JSON import/export or reattachment.

Recovery `savedAt` is the autosave status timestamp. The unchanged schema also requires `exportedAt`: recovery snapshots set it when persistent content changes, solely for schema compatibility. A manual JSON download sets `exportedAt` to that export's time. Neither timestamp is an effect dependency, so status/UI rerenders cannot create a save loop.

### Recovery UX and limits

There is no startup modal. The landing shows a compact valid-record card with saved time, video filename, Continue and Discard. `lastSaved` is updated only after validation and a successful load/write transaction, never from an arbitrary runtime snapshot. Pending writes keep the previous persisted record visible with Saving status and disable recovery actions until completion. A failed write never marks its revision Saved. Invalid recovery has an inline notice without Continue and an explicit paused-autosave status in SessionPanel.

Discard opens a named native confirmation dialog, initially focuses Keep, supports Escape/Cancel without clearing, and returns focus to the launcher. Successful clear moves focus to the landing and removes the card. Serialized clear follows pending writes, invalidates save reporting and suppresses the unchanged runtime snapshot so it cannot resurrect the record. It does not mutate domain state; a later committed content change or explicit lifecycle commit can establish recovery again. SessionPanel announces Saving / Saved locally / paused / unavailable through a polite status region.

The video File, Blob, binary, filesystem path and Object URL are never persisted. Recovery uses the same manual reattachment, metadata comparison and mismatch acceptance as JSON import. JSON export remains the portable manual backup; IndexedDB offers convenient same-browser/profile/origin recovery and can be evicted. There is no multi-session library or cloud sync. Concurrent tabs follow **last writer wins** without cross-tab coordination. An abrupt close before an asynchronous write commits can lose the latest change; this is not permanent archive storage.

## Exit Lifecycle

The main Exit opens `ExitAnalysisDialog`, a named native modal offering Save and exit, Exit without JSON backup and Cancel. It pauses playback and initially focuses Cancel, while keeping the current video, domain, event draft, filters and overlays intact. Pending EventForm create/edit state adds an unfinished-event warning. Review's Exit Review remains a separate action that only closes Review.

`exportCurrentAnalysis()` in VideoPlayer has no panel-open guard and returns whether canonical JSON download initiation succeeded. Both the Session panel and Exit use it, with the same snapshot, serializer, filename and download helper. It exports committed events only. An export error leaves the dialog, video, draft and recovery intact, with retry, Cancel and exit-without-export available. Download initiation does not prove that the browser ultimately saved the file.

Confirmed Exit calls `useSessionRecovery.settleForExit()`. It awaits bootstrap, schedules the current committed snapshot through the existing ordered save operation if its passive effect has not yet done so, and waits for the latest queued revision. Reference identity tracks which canonical snapshot actually succeeded; saved status alone is not evidence that the latest revision is safe. There is no second adapter, schema or persistence queue. Slow writes keep the dialog and active video with a short Finishing local save status. Cancel invalidates the Exit attempt so its late completion cannot leave the analysis.

Missing storage, write/load failure or protected invalid recovery require a warning and explicit Exit anyway acceptance when choosing no JSON backup. A successful JSON export still allows Exit after autosave has settled. Normal successful autosave adds no second confirmation. Exit never calls clear/discard; recovery deletion remains an explicit landing action.

Immediately before teardown, `recovery.suspend()` blocks subsequent writes until another lifecycle commit. The lifecycle coordinator cancels its candidate/token, the source hook discards probes and detaches the active video, and its normal owned-URL effect releases resources once. Active URL identity rejects late readiness/error callbacks after detach or replacement. Pending create/edit/delete state, Review, overlay, filters, errors and saved-event feedback clear. Committed domain data and canonical video metadata stay in memory, preventing an empty/video-less teardown snapshot; they have no Resume UI. New analysis still retains roster/player allocator while resetting events/event allocator only at final commit.

The full landing receives focus and shows How to Use, New analysis, Load analysis and any successfully saved recovery card. There is no runtime Resume or intermediate video-change view. Continuing uses recovery → Select video → common finalization, restoring only committed content. Cancel returns focus to Exit and preserves the previous workflow. Event/Quick Seek/global Escape handling and shortcut reassignment are suspended while the modal is open; the background workspace is inert.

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

Event tagging is disabled during drafts, overlays and Review. Quick Seek remains available while an active video is ready, including those states, subject to the guards. Exit dialog disables event shortcuts, Quick Seek and shortcut-assignment capture; its native Escape is Cancel. Settings captures assignment keys in the capture phase before analysis listeners; Escape cancels capture first and Tab remains navigation.

Escape workflow handling stays in `VideoPlayer`: draft/delete cancellation, then Review exit, then the open panel. Help/discard/Exit dialogs isolate their own keyboard handling. `EventForm` owns Ctrl+Enter / Cmd+Enter save handling.

## Review Flow

`getFilteredEvents` derives a timestamp-sorted list from event-type/player filters without mutating saved data. Review owns an index into that same list, not a separate event model:

```text
filtered events → Review index 0 → seek with lead-in → Previous / Next
```

Seeking uses a three-second lead-in clamped at zero; ordinary Events-panel clicks seek to the exact timestamp. Navigation stops at list boundaries. Invalid indices or unavailable workflows exit Review safely. Review disables mutations and panels; exiting returns focus to the video.

## Error Handling and Atomicity

- Invalid imports and cancelled candidates leave the existing analysis untouched. Request tokens ignore obsolete reads and completions after import UI unmount.
- Failed normal URL allocation returns an error before any reset or active-source replacement; the old URL remains owned and usable.
- Failed reattachment allocation preserves current domain data and the staged session for retry. Preparing another probe discards the old probe first; probe failure preserves the staged session and active source, but not the previous probe.
- Cancelling a file picker without a selected file does not activate or reset anything. Choose another explicitly discards the candidate before opening its picker.
- Export failures report an error without mutating analysis data.

These protections cover preparation failures, not a general transaction system. A later normal-video playback error clears event history under the existing policy. A restored-video playback error instead preserves imported data and restores reattachment metadata for retry.

## Accessibility

Help and recovery discard use named native modal dialogs. JSON loading uses named native file controls without a confirmation dialog. Valid JSON mounts the Select video step and focuses its launcher. Metadata reading has a focusable status region; mismatch focuses Choose another video rather than the accepting action. Explicit candidate cancellation returns focus to the landing recovery Continue button when available, otherwise the landing container. Panels and analysis workflows retain their focus-return targets. Player/text validation uses field-linked ARIA descriptions, and status/live regions announce saving, reading and shortcut feedback. These implementation measures do not establish full WCAG compliance.

## Testing Strategy

The Node.js test runner covers pure utilities and domain/hook operations, session roundtrips and invalid inputs, sparse/historical IDs, video lifecycle/error paths, shortcut guards/capture priority, Review and accessibility markup/handlers. Examples include [session import](tests/sessionImport.test.mjs), [video source](tests/videoSource.test.mjs), [analysis shortcuts](tests/analysisShortcuts.test.mjs) and [accessibility](tests/accessibility.test.mjs) tests.

The [custom harness](tests/helpers/componentHarness.mjs) simulates hooks, effects, handlers and media; it does not render a browser DOM. It cannot establish native dialog focus containment, real Tab order, screen-reader announcements, codec playback or responsive appearance. Those need browser verification. Standard checks are `npm test`, `npm run lint` and `npm run build`; the build includes TypeScript checking.

Recovery tests separate envelope/queue orchestration with an in-memory `RecoveryStore`, adapter transaction-event tests, and workspace integration through the harness. `analysisLifecycle.test.mjs` covers non-blocking landing states, staging without application, picker cancellation, preparation/activation failures, explicit mismatch acceptance, stale/repeated callbacks, late bootstrap, final-commit overwrite, pending persisted status and discard without resurrection. Phase B adds 23 integration cases for real JSON boundary → video probe → automatic commit in EN/HU, short structured-code errors, cancellation/retry, A/B reads and probes, pending-read replacement by New, mismatch decisions, atomic activation failure and ordered persistence. Pure validator, historical IDs, allocators and domain regressions remain intact. Phase C adds Exit integration coverage for localized choices, safe native dialog focus, draft preservation/discard, common export and download errors, pending autosave, late teardown callbacks, risk acceptance, shortcut suppression and recovery-based continuation. Resume-specific tests were moved to Exit Cancel, Exit/New and recovery flows; unrelated domain checks remain.

The harness does not prove actual IndexedDB durability, quota/eviction behavior or native focus. Manual checks still required: real Exit export initiation/failure, Cancel/Escape/focus, slow/failed autosave, Exit → recovery Continue, and real JSON → Select video → automatic analysis, recovery Continue through the same path, both native picker cancellations, explicit Cancel, mismatch/Choose another/Use anyway, CRUD → reload, Discard/Keep, invalid-record discard, failed storage with JSON backup, Tab/Escape, EN/HU and narrow viewports. `load-video.png` is outdated after the recovery-card and landing-load changes. `session.png` needs the Autosave/export-only panel recaptured. The six assets contain no separate import/reattachment screenshot; no PNG was changed. An Exit dialog screenshot and a recovery card capture should be added in Phase D. How to Use instructions were corrected minimally; its screenshot alt text continues to describe the existing images. Full guide and image refresh remain Phase D.

## Current Architectural Limitations

- Local recovery is a single same-browser/profile/origin slot, subject to eviction and last writer wins between tabs; no backend, accounts or cloud sync.
- Imported sessions require manual video reattachment; metadata matching is heuristic, not cryptographic identity.
- No true browser E2E suite; focus, media and visual integration need manual checks.
- `VideoPlayer` still coordinates playback, Review, drafts, overlays and focus. The extracted hooks narrow ownership without removing that remaining UI coupling.
