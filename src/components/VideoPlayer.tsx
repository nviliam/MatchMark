import { diagnosticText } from "../i18n/diagnostics";
import { useTranslation } from "../i18n/useTranslation";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { EventDetails, EventType, MatchEvent, PendingEvent } from "../types/event";
import { DEFAULT_EVENT_FILTERS, getFilteredEvents, type EventFilters } from "../utils/eventFiltering";
import { REVIEW_LEAD_IN_SECONDS } from "../config/review";
import { getReviewSeekTime } from "../utils/review";
import type { Player } from "../types/player";
import { useMatchSession } from "../hooks/useMatchSession";
import { useVideoSource } from "../hooks/useVideoSource";
import { useAnalysisShortcuts } from "../hooks/useAnalysisShortcuts";
import PlayersPanel from "./PlayersPanel";
import EventButtons from "./EventButtons";
import EventForm from "./EventForm";
import EventsPanel from "./EventsPanel";
import ShortcutsPanel from "./ShortcutsPanel";
import SessionPanel from "./SessionPanel";
import SavedEventSummary from "./SavedEventSummary";
import DeleteEventConfirmation from "./DeleteEventConfirmation";
import ReviewControls from "./ReviewControls";
import type { EventShortcuts } from "../config/eventShortcuts";
import VideoPicker from "./VideoPicker";
import { createSessionSnapshot, downloadSession } from "../utils/session";
import type { MatchMarkSession, SessionVideoMetadata } from "../types/session";
import { useSessionRecovery } from "../hooks/useSessionRecovery";
import type { RecoveryStore } from "../utils/indexedDbRecovery";
import LandingRecoveryCard from "./LandingRecoveryCard";
import ExitAnalysisDialog from "./ExitAnalysisDialog";
import VideoReattachment from "./VideoReattachment";
import { useAnalysisLifecycle } from "../hooks/useAnalysisLifecycle";
import { compareVideoMetadata } from "../utils/videoReattachment";
import { isSupportedVideoFile } from "../utils/video";

type EventDraft = PendingEvent & (
  | { mode: "create" }
  | { mode: "edit"; original: MatchEvent; origin: "events" | "summary"; returnFocus?: readonly number[] }
);
type EventDeletion = { id: number; origin: "events" | "summary" };

type Props = {
  eventShortcuts: EventShortcuts;
  onEventShortcutsChange: (shortcuts: EventShortcuts) => void;
  isAnalysisActive: boolean;
  onAnalysisActiveChange: (active: boolean) => void;
  recoveryStore?: RecoveryStore | null;
};

function VideoPlayer({ isAnalysisActive, onAnalysisActiveChange, eventShortcuts, onEventShortcutsChange, recoveryStore }: Props) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const session = useMatchSession();
  const { events, players } = session;
  const source = useVideoSource();
  const lifecycle = useAnalysisLifecycle();
  const recoveryContinueRef = useRef<HTMLButtonElement | null>(null);
  const preparationRef = useRef<HTMLVideoElement | null>(null);
  const landingRef = useRef<HTMLElement | null>(null);
  const returnToLanding = useRef<"landing" | "recovery" | null>(null);
  const videoUrl = source.active?.url ?? null;
  const isVideoReady = source.active?.ready ?? false;
  const { createdAt, nextPlayerId, nextEventId, match } = session.getSessionData();
  const { fileName, fileSize, duration } = source.sessionVideo ?? {};
  // Empty landing has no creation time/video metadata and is never recoverable.
  // Only persistent content is a dependency; UI renders and playback cannot save.
  const snapshot = useMemo(() => createdAt && fileName !== undefined ? createSessionSnapshot({
    events, players, createdAt, nextPlayerId, nextEventId, match,
    video: { fileName, fileSize: fileSize ?? null, duration: duration ?? null }, exportedAt: new Date().toISOString(),
  }) : null, [events, players, createdAt, nextPlayerId, nextEventId, match, fileName, fileSize, duration]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<EventDraft | null>(null);
  const pendingRef = useRef<EventDraft | null>(null);
  const [formSaveError, setFormSaveError] = useState(false);
  const changePending = useCallback((draft: EventDraft | null) => {
    pendingRef.current = draft;
    setPending(draft);
    setFormSaveError(false);
  }, []);
  const [exitState, setExitState] = useState<{ busy: boolean; exportError: boolean; needsRiskAcceptance: boolean } | null>(null);
  const exitAttempt = useRef(0);
  const exitInFlight = useRef(false);
  const exitOpen = useRef(false);
  const exitButtonRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => () => { exitAttempt.current++; }, []);
  const [showSavedEvent, setShowSavedEvent] = useState(false);
  const [pendingDeletion, setPendingDeletion] = useState<EventDeletion | null>(null);
  const pendingDeletionRef = useRef<EventDeletion | null>(null);
  const pendingDeleteId = pendingDeletion?.id ?? null;
  const changePendingDeletion = useCallback((request: EventDeletion | null) => {
    pendingDeletionRef.current = request;
    setPendingDeletion(request);
  }, []);
  const [overlay, setOverlay] = useState<"events" | "players" | "shortcuts" | "session" | null>(null);
  const [editFocusIds, setEditFocusIds] = useState<readonly number[] | null>(null);
  const returnFromEventsEdit = useCallback((draft: Extract<EventDraft, { mode: "edit" }>) => {
    changePending(null);
    setShowSavedEvent(false);
    setEditFocusIds(draft.returnFocus ?? [draft.original.id]);
    setOverlay("events");
  }, [changePending]);
  const [filters, setFilters] = useState<EventFilters>(DEFAULT_EVENT_FILTERS);
  const filteredEvents = useMemo(() => getFilteredEvents(events, filters), [events, filters]);
  // Review owns an index only; the existing filtered list remains its source of truth.
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [exportError, setExportError] = useState("");
  const isReviewMode = reviewIndex !== null;
  const currentReviewEvent = reviewIndex !== null ? filteredEvents[reviewIndex] : undefined;
  const isEventsOpen = overlay === "events";
  const isShortcutsOpen = overlay === "shortcuts";
  const isSessionOpen = overlay === "session";
  const isPlayersOpen = overlay === "players";
  const savedEvent = showSavedEvent ? events.at(-1) : undefined;
  const eventsButtonRef = useRef<HTMLButtonElement | null>(null);
  const shortcutsButtonRef = useRef<HTMLButtonElement | null>(null);
  const sessionButtonRef = useRef<HTMLButtonElement | null>(null);
  const playersButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusAttachedVideo = useRef(false);
  const workflowDisabled = !videoUrl || !isVideoReady || !isAnalysisActive
    || pending !== null || pendingDeleteId !== null;
  // Guarded adjustment for external list/session changes: discard an invalid Review
  // before committing its UI, rather than scheduling a second render from an effect.
  if (reviewIndex !== null && (!currentReviewEvent || workflowDisabled)) {
    setReviewIndex(null);
  }
  const eventsDisabled = workflowDisabled || isReviewMode || exitState !== null;
  const eventActionsDisabled = eventsDisabled || overlay !== null;
  const pendingDeleteEvent = events.find(event => event.id === pendingDeleteId);
  // Retained callbacks must obey the current workflow, not the render that created them.
  const eventActionAccess = useRef({ eventsAllowed: false, summaryAllowed: false, confirmAllowed: false, formAllowed: false,
    visibleEvents: filteredEvents, committedEvents: events, savedEvent });
  useEffect(() => {
    eventActionAccess.current = {
      eventsAllowed: !eventsDisabled && isEventsOpen,
      summaryAllowed: !eventActionsDisabled,
      confirmAllowed: Boolean(videoUrl && isVideoReady && isAnalysisActive && !pending && !isReviewMode && !exitState),
      formAllowed: Boolean(videoUrl && isVideoReady && isAnalysisActive && !isReviewMode && !exitState),
      visibleEvents: filteredEvents, committedEvents: events, savedEvent,
    };
  }, [eventsDisabled, isEventsOpen, eventActionsDisabled, videoUrl, isVideoReady,
    isAnalysisActive, pending, isReviewMode, exitState, filteredEvents, events, savedEvent]);

  const seekVideo = useCallback((timestamp: number) => {
    const video = videoRef.current;
    if (!video || workflowDisabled || exitState !== null) return;
    video.currentTime = timestamp;
  }, [workflowDisabled, exitState]);

  const handleExitReview = useCallback(() => {
    setReviewIndex(null);
    videoRef.current?.focus();
  }, []);

  useEffect(() => {
    if (currentReviewEvent) seekVideo(getReviewSeekTime(currentReviewEvent.timestamp, REVIEW_LEAD_IN_SECONDS));
  }, [reviewIndex, currentReviewEvent, seekVideo]);

  function handleStartReview() {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current || !isEventsOpen || filteredEvents.length === 0) return;
    setReviewIndex(0);
    setOverlay(null);
  }

  function handleReviewStep(direction: -1 | 1) {
    if (reviewIndex === null || workflowDisabled) return;
    const nextIndex = reviewIndex + direction;
    if (nextIndex < 0 || nextIndex >= filteredEvents.length) return;
    setReviewIndex(nextIndex);
  }

  const handleCloseEvents = useCallback(() => {
    if (pendingRef.current || pendingDeletionRef.current || exitOpen.current) return;
    setOverlay(null);
    eventsButtonRef.current?.focus();
  }, []);

  function handleOpenEvents() {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current) return;
    setOverlay("events");
  }

  const handleCloseShortcuts = useCallback(() => {
    if (pendingRef.current || pendingDeletionRef.current || exitOpen.current) return;
    setOverlay(null);
    shortcutsButtonRef.current?.focus();
  }, []);

  function handleOpenShortcuts() {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current) return;
    setOverlay("shortcuts");
  }

  const handleCloseSession = useCallback(() => {
    if (pendingRef.current || pendingDeletionRef.current || exitOpen.current) return;
    setOverlay(null);
    sessionButtonRef.current?.focus();
  }, []);

  function handleOpenSession() {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current) return;
    setExportError("");
    setOverlay("session");
  }

  function exportCurrentAnalysis(): boolean {
    if (!snapshot) return false;
    try {
      downloadSession({ ...snapshot, exportedAt: new Date().toISOString() });
      return true;
    } catch { return false; }
  }

  function handleExportSession() {
    if (eventsDisabled || !isSessionOpen) return;
    setExportError(exportCurrentAnalysis() ? "" : "Session export failed. Please try again. Your current work is unchanged.");
  }

  function handleImportSession(importedSession: MatchMarkSession) {
    if (isAnalysisActive) return;
    source.discardCandidate();
    lifecycle.stage({ source: "import", session: importedSession });
    setError("");
  }

  const recovery = useSessionRecovery(snapshot, importedSession => {
    source.discardCandidate();
    lifecycle.stage({ source: "recovery", session: importedSession });
    setError("");
  }, recoveryStore);

  function cancelPreparation() {
    returnToLanding.current = "recovery";
    lifecycle.cancel();
    source.discardCandidate();
    setError("");
  }

  useEffect(() => {
    if (returnToLanding.current && !lifecycle.candidate && !isAnalysisActive) {
      const destination = returnToLanding.current;
      returnToLanding.current = null;
      if (destination === "recovery" && recoveryContinueRef.current) recoveryContinueRef.current.focus();
      else landingRef.current?.focus();
    }
  }, [lifecycle.candidate, isAnalysisActive]);

  function finalizeRestoration(token: number, file: File, metadata: SessionVideoMetadata, acceptedMismatch = false) {
    const candidate = lifecycle.candidate;
    if (!candidate || candidate.source === "new" || !lifecycle.isCurrent(token)
      || !isSupportedVideoFile(file) || metadata.duration === null || !Number.isFinite(metadata.duration) || metadata.duration < 0) return false;
    const comparison = compareVideoMetadata(candidate.session.video, metadata, candidate.session.events);
    if (comparison.hasWarning && !acceptedMismatch) return false;
    return lifecycle.commit(token, () => {
      const result = source.activatePreparedVideo(file, metadata, true, () => {
        videoRef.current?.pause();
        session.applyImportedSession(candidate.session);
        resetEventFilters();
        changePending(null);
        changePendingDeletion(null);
        setShowSavedEvent(false);
        setOverlay(null);
        setExportError("");
        focusAttachedVideo.current = true;
        if (videoRef.current) videoRef.current.currentTime = 0;
        onAnalysisActiveChange(true);
        recovery.commit();
      });
      return result.ok;
    });
  }

  function handleOpenPlayers() {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current) return;
    setOverlay("players");
  }

  const handleClosePlayers = useCallback(() => {
    if (pendingRef.current || pendingDeletionRef.current || exitOpen.current) return;
    setOverlay(null);
    playersButtonRef.current?.focus();
  }, []);

  function handleAddPlayer(name: string, number: string): boolean {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current || !isPlayersOpen) return false;
    return session.addPlayer(name, number);
  }

  function handleUpdatePlayer(id: Player["id"], name: string, number: string): boolean {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current || !isPlayersOpen) return false;
    return session.updatePlayer(id, name, number);
  }

  function handleDeletePlayer(id: Player["id"]): boolean {
    if (eventsDisabled || pendingRef.current || pendingDeletionRef.current || !isPlayersOpen || !session.deletePlayer(id)) return false;
    setFilters((current) => current.playerId === id ? { ...current, playerId: "all" } : current);
    return true;
  }

  const handleEvent = useCallback((type: EventType) => {
    const video = videoRef.current;
    if (!video || eventActionsDisabled || pendingRef.current || pendingDeletionRef.current || exitOpen.current) return;
    setShowSavedEvent(false);
    changePending({ mode: "create", type, timestamp: video.currentTime });
  }, [eventActionsDisabled, changePending]);

  useAnalysisShortcuts({
    shortcuts: eventShortcuts,
    eventShortcutsEnabled: !eventActionsDisabled,
    quickSeekEnabled: Boolean(videoUrl && isVideoReady && isAnalysisActive && !exitState),
    videoRef,
    onEventShortcut: handleEvent,
  });

  useEffect(() => {
    if (focusAttachedVideo.current && isAnalysisActive && isVideoReady) {
      focusAttachedVideo.current = false;
      videoRef.current?.focus();
    }
  }, [isAnalysisActive, isVideoReady]);

  const handleCancel = useCallback(() => {
    if (exitOpen.current) return;
    if (pendingDeletion !== null) {
      if (pendingDeletionRef.current !== pendingDeletion) return;
      changePendingDeletion(null);
      if (pendingDeletion.origin === "events") return;
    } else {
      if (pendingRef.current !== pending) return;
      if (pending?.mode === "edit" && pending.origin === "events") {
        returnFromEventsEdit(pending);
        return;
      }
      setShowSavedEvent(pending?.mode === "edit");
      changePending(null);
    }
    videoRef.current?.focus();
  }, [pending, pendingDeletion, changePendingDeletion, changePending, returnFromEventsEdit]);

  useEffect(() => {
    if ((!pending && pendingDeleteId === null && overlay === null && !isReviewMode) || !isAnalysisActive || exitState) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat || event.isComposing || event.defaultPrevented
        || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      // Shortcut capture consumes Escape in its capture listener before this handler.
      if (pending || pendingDeleteId !== null) handleCancel();
      else if (isReviewMode) handleExitReview();
      else if (isShortcutsOpen) handleCloseShortcuts();
      else if (isSessionOpen) handleCloseSession();
      else if (isPlayersOpen) handleClosePlayers();
      else handleCloseEvents();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [exitState, pending, pendingDeleteId, overlay, isShortcutsOpen, isSessionOpen, isAnalysisActive, isReviewMode,
    handleCancel, handleCloseEvents, handleCloseShortcuts, handleCloseSession, handleExitReview, isPlayersOpen, handleClosePlayers]);

  function handleExit() {
    if (!isAnalysisActive || !videoUrl || !source.isCurrentActive(videoUrl) || exitState) return;
    videoRef.current?.pause();
    exitAttempt.current++;
    exitInFlight.current = false;
    exitOpen.current = true;
    setExitState({ busy: false, exportError: false, needsRiskAcceptance: false });
  }

  function cancelExit() {
    exitOpen.current = false;
    exitAttempt.current++;
    exitInFlight.current = false;
    setExitState(null);
    exitButtonRef.current?.focus();
  }

  async function confirmExit(exportBackup: boolean, acceptRisk = false) {
    if (!exitState || !exitOpen.current || exitInFlight.current) return;
    exitInFlight.current = true;
    const attempt = exitAttempt.current;
    if (exportBackup && !exportCurrentAnalysis()) {
      exitInFlight.current = false;
      setExitState({ ...exitState, busy: false, exportError: true });
      return;
    }
    setExitState({ ...exitState, busy: true, exportError: false });
    const saved = await recovery.settleForExit();
    if (exitAttempt.current !== attempt) return;
    exitInFlight.current = false;
    if (!exportBackup && !saved && !acceptRisk) {
      setExitState({ busy: false, exportError: false, needsRiskAcceptance: true });
      return;
    }
    // Preserve committed domain/metadata. Suspend writes before resource/UI
    // teardown so only a later lifecycle commit may replace local recovery.
    recovery.suspend();
    lifecycle.cancel();
    source.discardCandidate();
    videoRef.current?.pause();
    source.clearActiveVideo();
    resetEventFilters();
    changePending(null);
    changePendingDeletion(null);
    setShowSavedEvent(false);
    setOverlay(null);
    setExportError("");
    setError("");
    focusAttachedVideo.current = false;
    returnToLanding.current = "landing";
    setExitState(null);
    exitAttempt.current++;
    exitOpen.current = false;
    onAnalysisActiveChange(false);
  }

  function resetEventFilters() {
    setFilters(DEFAULT_EVENT_FILTERS);
    setReviewIndex(null);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file || isAnalysisActive || exitState) return;
    // Allow selecting the same file again after a playback failure.
    event.currentTarget.value = "";
    const result = source.prepareReattachment(file, "new");
    if (result.ok) lifecycle.stage({ source: "new" });
    else lifecycle.cancel();
    setError(result.ok ? "" : result.error);
  }

  function finalizeNewVideo(token: number, url: string, duration: number | null) {
    const prepared = source.candidate;
    if (!lifecycle.isCurrent(token) || !prepared || !source.isCurrentCandidate(url)) return;
    if (duration === null || !Number.isFinite(duration) || duration < 0) {
      failPreparation(token, url);
      return;
    }
    const metadata = { fileName: prepared.file.name, fileSize: prepared.file.size, duration };
    lifecycle.commit(token, () => {
      const result = source.activatePreparedVideo(prepared.file, metadata, false, () => {
        videoRef.current?.pause();
        if (videoRef.current) videoRef.current.currentTime = 0;
        session.resetAnalysisSession(new Date().toISOString());
        resetEventFilters();
        setOverlay(null);
        changePendingDeletion(null);
        setShowSavedEvent(false);
        changePending(null);
        onAnalysisActiveChange(true);
        recovery.commit();
      });
      setError(result.ok ? "" : result.error);
      return result.ok;
    });
  }

  function failPreparation(token: number, url: string) {
    if (!lifecycle.isCurrent(token) || !source.isCurrentCandidate(url)) return;
    lifecycle.cancel();
    source.discardCandidate();
    setError("Video metadata could not be read. Please choose another video. Your session has been kept.");
  }

  function handleVideoError() {
    if (!videoUrl || !source.isCurrentActive(videoUrl) || exitInFlight.current) return;
    if (source.handleActiveError()) {
      // A failed restored video must never run the normal session-clearing error path.
      setOverlay(null);
      setReviewIndex(null);
      if (snapshot) lifecycle.stage({ source: "recovery", session: snapshot });
      onAnalysisActiveChange(false);
      setError("This video could not be played. Your session has been kept. Please reattach a supported video.");
      return;
    }
    resetEventFilters();
    setOverlay(null);
    onAnalysisActiveChange(false);
    session.clearEvents();
    changePendingDeletion(null);
    setShowSavedEvent(false);
    changePending(null);
    setError("This video format or codec is not supported by your browser. For best compatibility, use an MP4 video encoded with H.264.");
  }

  function handleEdit() {
    const target = eventActionAccess.current.savedEvent;
    if (!target || target.id !== savedEvent?.id || !eventActionAccess.current.summaryAllowed || pendingRef.current
      || pendingDeletionRef.current || exitOpen.current) return;
    changePending({ mode: "edit", type: target.type, timestamp: target.timestamp, original: target, origin: "summary" });
    setShowSavedEvent(false);
  }

  function handleRequestEventEdit(id: number) {
    const access = eventActionAccess.current;
    if (!access.eventsAllowed || pendingRef.current || pendingDeletionRef.current || exitOpen.current) return;
    const index = access.visibleEvents.findIndex(event => event.id === id);
    const target = access.committedEvents.find(event => event.id === id);
    if (index < 0 || !target) return;
    const returnFocus = [id, ...access.visibleEvents.slice(index + 1).map(event => event.id),
      ...access.visibleEvents.slice(0, index).reverse().map(event => event.id)];
    changePending({ mode: "edit", type: target.type, timestamp: target.timestamp, original: target, origin: "events", returnFocus });
    setShowSavedEvent(false);
    setOverlay(null);
  }

  function handleRequestDelete() {
    if (!savedEvent || !eventActionAccess.current.summaryAllowed || pendingRef.current
      || eventActionAccess.current.savedEvent?.id !== savedEvent.id || pendingDeletionRef.current || exitOpen.current) return;
    changePendingDeletion({ id: savedEvent.id, origin: "summary" });
  }

  function handleRequestEventDelete(id: number) {
    if (!eventActionAccess.current.eventsAllowed || pendingRef.current || pendingDeletionRef.current || exitOpen.current
      || !eventActionAccess.current.visibleEvents.some(event => event.id === id)) return;
    changePendingDeletion({ id, origin: "events" });
  }

  function handleConfirmDelete() {
    if (!pendingDeletion || pendingDeletionRef.current !== pendingDeletion
      || pendingRef.current || !eventActionAccess.current.confirmAllowed || exitOpen.current) return;
    const deleted = session.deleteEvent(pendingDeletion.id);
    changePendingDeletion(null);
    if (pendingDeletion.origin === "events") {
      if (deleted) setShowSavedEvent(false);
    } else videoRef.current?.focus();
  }

  function handleSave(playerId: number | undefined, details: EventDetails) {
    if (!pending || pendingRef.current !== pending || exitOpen.current
      || !eventActionAccess.current.formAllowed || pending.type !== details.type) return;
    const saved = pending.mode === "edit"
      ? session.updateEvent(pending.original, playerId, details)
      : session.saveEvent(pending.timestamp, playerId, details);
    if (!saved) {
      if (pending.mode === "edit") setFormSaveError(true);
      return;
    }
    if (pending.mode === "edit" && pending.origin === "events") {
      returnFromEventsEdit(pending);
      return;
    }
    setShowSavedEvent(true);
    changePending(null);
    videoRef.current?.focus();
  }

  function seekToEvent(timestamp: number) {
    const video = videoRef.current;
    if (!video || eventsDisabled || pendingRef.current || pendingDeletionRef.current) return;
    seekVideo(timestamp);
    setOverlay(null);
    video.focus();
  }

  return (
    <section ref={landingRef} tabIndex={-1} className="video-player" aria-label={t("video.group")}>
      {!isAnalysisActive && lifecycle.candidate && lifecycle.candidate.source !== "new" && <section className="panel recovery-preparation" aria-label={t("restore.selectVideo")}>
        <h2>{t("restore.selectVideo")}</h2>
        <VideoReattachment key={lifecycle.candidate.token} expected={lifecycle.candidate.session.video}
          events={lifecycle.candidate.session.events} onCancel={cancelPreparation}
          onAttach={(file, metadata, accepted) => finalizeRestoration(lifecycle.candidate!.token, file, metadata, accepted)} />
      </section>}
      {lifecycle.candidate?.source === "new" && source.candidate && <div>
        <p role="status">{t("lifecycle.preparing")}</p>
        <video key={source.candidate.url} ref={preparationRef} src={source.candidate.url} hidden preload="metadata"
          aria-label={t("reattach.preview")}
          onLoadedMetadata={event => finalizeNewVideo(lifecycle.candidate!.token, source.candidate!.url,
            event?.currentTarget.duration ?? preparationRef.current?.duration ?? videoRef.current?.duration ?? null)}
          onError={() => failPreparation(lifecycle.candidate!.token, source.candidate!.url)} />
        <button type="button" onClick={cancelPreparation}>{t("lifecycle.cancelVideo")}</button>
      </div>}
      {!isAnalysisActive && (!lifecycle.candidate || lifecycle.candidate.source === "new") && <VideoPicker isPreparingVideo={lifecycle.candidate?.source === "new"} onSelectVideo={handleFileChange}
        onImportSession={handleImportSession} />}
      {!isAnalysisActive && (!lifecycle.candidate || lifecycle.candidate.source === "new") && <LandingRecoveryCard {...recovery} continueRef={recoveryContinueRef}
        onDiscarded={() => landingRef.current?.focus()} />}
      {exitState && <ExitAnalysisDialog {...exitState} hasDraft={pending !== null}
        autosaveUnavailable={recovery.autosave.state === "unavailable" || recovery.bootstrap.state === "invalid"}
        onCancel={cancelExit} onConfirm={confirmExit} />}
      {error && <p className="error-message" role="alert">{diagnosticText(error, t)}</p>}
      {videoUrl && (
        <>
          <div className={`tagging-workspace${isReviewMode ? " tagging-workspace-review" : ""}`} hidden={!isAnalysisActive} inert={exitState !== null}>
            {!isReviewMode && <EventButtons disabled={eventActionsDisabled} shortcuts={eventShortcuts}
              onSelect={handleEvent} onExit={handleExit} exitButtonRef={exitButtonRef} isExitOpen={exitState !== null} onOpenEvents={handleOpenEvents}
              eventsDisabled={eventsDisabled} isEventsOpen={isEventsOpen} eventsButtonRef={eventsButtonRef}
              onOpenShortcuts={handleOpenShortcuts} isShortcutsOpen={isShortcutsOpen} shortcutsButtonRef={shortcutsButtonRef}
              onOpenSession={handleOpenSession} isSessionOpen={isSessionOpen} sessionButtonRef={sessionButtonRef}
              onOpenPlayers={handleOpenPlayers} isPlayersOpen={isPlayersOpen} playersButtonRef={playersButtonRef} />}
            <div className="video-stage">
              <video key={videoUrl} ref={videoRef} src={videoUrl}
                onLoadedMetadata={() => {
                  if (!source.isCurrentActive(videoUrl)) return;
                  if (!isVideoReady) {
                    source.markActiveReady(videoRef.current?.duration ?? null);
                    onAnalysisActiveChange(true);
                  }
                }}
                onError={handleVideoError}
                onRateChange={(event) => {
                  if (event.currentTarget.playbackRate !== 1) event.currentTarget.playbackRate = 1;
                }}
                controls playsInline preload="metadata" tabIndex={0} aria-label={t("video.selected")}>{t("video.unsupported")}</video>
              {isEventsOpen && isAnalysisActive && (
                <EventsPanel events={filteredEvents} totalEventCount={events.length}
                  selectedEventType={filters.eventType}
                  onEventTypeChange={(eventType) => {
                    if (!eventsDisabled && !pendingRef.current && !pendingDeletionRef.current) setFilters((previous) => ({ ...previous, eventType }));
                  }}
                  players={players} selectedPlayerId={filters.playerId}
                  onPlayerChange={(playerId) => {
                    if (!eventsDisabled && !pendingRef.current && !pendingDeletionRef.current) setFilters((previous) => ({ ...previous, playerId }));
                  }}
                  disabled={!videoUrl || !isVideoReady || !isAnalysisActive || pending !== null || isReviewMode || exitState !== null}
                  deletingEventId={pendingDeletion?.origin === "events" ? pendingDeleteId : null}
                  deletingEvent={pendingDeleteEvent} onRequestDelete={handleRequestEventDelete}
                  onRequestEdit={handleRequestEventEdit} editFocusIds={editFocusIds}
                  onEditFocusHandled={() => setEditFocusIds(null)}
                  onCancelDelete={handleCancel} onConfirmDelete={handleConfirmDelete}
                  onClose={handleCloseEvents} onSeek={seekToEvent} onStartReview={handleStartReview} />
              )}
              {isShortcutsOpen && isAnalysisActive && (
                <ShortcutsPanel disabled={exitState !== null} shortcuts={eventShortcuts} onChange={onEventShortcutsChange} onClose={handleCloseShortcuts} />
              )}
              {isSessionOpen && isAnalysisActive && (
                <SessionPanel onExportSession={handleExportSession} exportError={diagnosticText(exportError, t)}
                  autosave={recovery.autosave}
                  onClose={handleCloseSession} />
              )}
              {isPlayersOpen && isAnalysisActive && (
                <PlayersPanel players={players} events={events} onAdd={handleAddPlayer} onUpdate={handleUpdatePlayer}
                  onDelete={handleDeletePlayer} onClose={handleClosePlayers} />
              )}
            </div>
            <div className="bottom-rail">
              {isReviewMode && currentReviewEvent && (
                <ReviewControls players={players} event={currentReviewEvent} index={reviewIndex} total={filteredEvents.length}
                  onPrevious={() => handleReviewStep(-1)} onNext={() => handleReviewStep(1)}
                  onExit={handleExitReview} />
              )}
              {!isReviewMode && !pending && pendingDeletion?.origin === "summary" && (
                <DeleteEventConfirmation event={pendingDeleteEvent} disabled={!isVideoReady || !isAnalysisActive || exitState !== null}
                  onCancel={handleCancel} onConfirm={handleConfirmDelete} />
              )}
              {!isReviewMode && !pending && !pendingDeletion && savedEvent && (
                <SavedEventSummary players={players} event={savedEvent} onEdit={handleEdit} onDelete={handleRequestDelete}
                  disabled={eventActionsDisabled} />
              )}
              {pending && (
                <EventForm key={pending.mode === "edit" ? `edit-${pending.original.id}` : `create-${pending.type}`}
                  players={players} pending={pending} initialEvent={pending.mode === "edit" ? pending.original : undefined}
                  saveError={formSaveError ? t("workflow.saveError") : undefined} disabled={!isVideoReady || !isAnalysisActive || exitState !== null}
                  onSave={handleSave} onCancel={handleCancel} />
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default VideoPlayer;
