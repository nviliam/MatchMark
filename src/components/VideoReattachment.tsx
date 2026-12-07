import { diagnosticText } from "../i18n/diagnostics";
import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { MatchEvent } from "../types/event";
import type { SessionVideoMetadata } from "../types/session";
import { compareVideoMetadata } from "../utils/videoReattachment";
import { VIDEO_FILE_ACCEPT } from "../utils/video";
import { useVideoSource } from "../hooks/useVideoSource";

type Props = {
  expected: SessionVideoMetadata;
  events: readonly MatchEvent[];
  onAttach: (file: File, metadata: SessionVideoMetadata, acceptedMismatch?: boolean) => boolean;
  onCancel: () => void;
};

export default function VideoReattachment({ expected, events, onAttach, onCancel }: Props) {
  const { t } = useTranslation();
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const source = useVideoSource();
  const { candidate } = source;
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const readingRef = useRef<HTMLParagraphElement | null>(null);
  const anotherRef = useRef<HTMLButtonElement | null>(null);
  const hadCandidate = useRef(false);
  const submittedUrl = useRef<string | null>(null);
  const pickerOpen = useRef(false);
  const comparison = candidate?.metadata ? compareVideoMetadata(expected, candidate.metadata, events) : null;

  useEffect(() => { launcherRef.current?.focus(); }, []);
  useEffect(() => {
    const input = inputRef.current;
    const cancelPicker = () => { pickerOpen.current = false; };
    input?.addEventListener("cancel", cancelPicker);
    return () => input?.removeEventListener("cancel", cancelPicker);
  }, []);
  useEffect(() => {
    if (candidate) {
      hadCandidate.current = true;
      if (comparison?.hasWarning) anotherRef.current?.focus();
      else if (!candidate.metadata) readingRef.current?.focus();
    } else if (hadCandidate.current || error) {
      hadCandidate.current = false;
      launcherRef.current?.focus();
    }
  }, [candidate, comparison?.hasWarning, error]);

  function openPicker() {
    if (pickerOpen.current) return;
    pickerOpen.current = true;
    inputRef.current?.click();
  }

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    pickerOpen.current = false;
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    submittedUrl.current = null;
    const result = source.prepareReattachment(file);
    setError(result.ok ? "" : result.error);
  }

  function cancel() {
    source.discardCandidate();
    onCancel();
  }

  function metadataFailed(url: string) {
    if (!source.isCurrentCandidate(url) || submittedUrl.current === url) return;
    source.discardCandidate();
    setError("Video metadata could not be read. Please choose another video. Your session has been kept.");
  }

  function attach(url: string, file: File, metadata: SessionVideoMetadata, accepted: boolean) {
    if (!source.isCurrentCandidate(url) || submittedUrl.current === url) return;
    submittedUrl.current = url;
    if (!onAttach(file, metadata, accepted)) {
      source.discardCandidate();
      submittedUrl.current = null;
      setError("This video could not be attached. Your imported session has been kept. Please try again.");
    }
  }

  return <div className="video-reattachment">
    <input ref={inputRef} type="file" accept={VIDEO_FILE_ACCEPT} hidden aria-label={t("reattach.input")} onChange={selectFile} />
    {!candidate && <div className="reattachment-actions">
      <button ref={launcherRef} className="button-primary" type="button" onClick={openPicker}>{t("reattach.action")}</button>
      <button type="button" onClick={cancel}>{t("common.cancel")}</button>
    </div>}
    {error && <p className="error-message" role="alert">{diagnosticText(error, t)}</p>}
    {candidate && <>
      <video key={candidate.url} src={candidate.url} preload="metadata" hidden aria-label={t("reattach.preview")}
        onLoadedMetadata={event => {
          if (!source.isCurrentCandidate(candidate.url) || submittedUrl.current === candidate.url) return;
          const duration = event.currentTarget.duration;
          if (!Number.isFinite(duration) || duration < 0) { metadataFailed(candidate.url); return; }
          const metadata = source.recordCandidateMetadata(candidate.url, duration);
          if (metadata && !compareVideoMetadata(expected, metadata, events).hasWarning) attach(candidate.url, candidate.file, metadata, false);
        }} onError={() => metadataFailed(candidate.url)} />
      {!candidate.metadata && <>
        <p ref={readingRef} tabIndex={-1} role="status">{t("reattach.reading")}</p>
        <button type="button" onClick={cancel}>{t("common.cancel")}</button>
      </>}
      {comparison?.hasWarning && <section className="video-match-result video-match-warning" aria-labelledby="video-comparison-title">
        <h3 id="video-comparison-title">{t("reattach.mismatch")}</h3>
        <div className="reattachment-actions">
          <button ref={anotherRef} type="button" onClick={() => {
            source.discardCandidate(); setError(""); openPicker();
          }}>{t("reattach.another")}</button>
          <button type="button" onClick={() => {
            if (candidate.metadata) attach(candidate.url, candidate.file, candidate.metadata, true);
          }}>{t("reattach.anyway")}</button>
        </div>
      </section>}
    </>}
  </div>;
}
