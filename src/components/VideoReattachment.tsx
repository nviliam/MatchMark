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
  onAttach: (file: File, metadata: SessionVideoMetadata) => void;
};



export default function VideoReattachment({ expected, events, onAttach }: Props) {
  const { t } = useTranslation();
  const describe = (value: number | null, unit: "bytes" | "seconds") => value === null ? t("common.unknown") : t(`reattach.${unit}`, { value });
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const source = useVideoSource();
  const { candidate } = source;
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const readingRef = useRef<HTMLParagraphElement | null>(null);
  const resultRef = useRef<HTMLElement | null>(null);
  const hadCandidate = useRef(false);

  useEffect(() => { launcherRef.current?.focus(); }, []);
  useEffect(() => {
    if (candidate) {
      hadCandidate.current = true;
      if (candidate.metadata) resultRef.current?.focus();
      else readingRef.current?.focus();
    } else if (hadCandidate.current || error) {
      hadCandidate.current = false;
      launcherRef.current?.focus();
    }
  }, [candidate, error]);

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const result = source.prepareReattachment(file);
    setError(result.ok ? "" : result.error);
  }

  function metadataFailed() {
    if (!candidate || !source.isCurrentCandidate(candidate.url)) return;
    source.discardCandidate();
    setError("Video metadata could not be read. Please choose another video. Your session has been kept.");
  }

  const metadata = candidate?.metadata;
  const comparison = metadata ? compareVideoMetadata(expected, metadata, events) : null;
  const allMatch = comparison && [comparison.fileName, comparison.fileSize, comparison.duration].every(value => value === "match");
  return <div className="video-reattachment">
    <input ref={inputRef} type="file" accept={VIDEO_FILE_ACCEPT} hidden aria-label={t("reattach.input")} onChange={selectFile} />
    {!candidate && <button ref={launcherRef} className="button-primary" type="button" onClick={() => inputRef.current?.click()}>{t("reattach.action")}</button>}
    {error && <p className="error-message" role="alert">{diagnosticText(error, t)}</p>}
    {candidate && <>
      <video key={candidate.url} src={candidate.url} preload="metadata" hidden aria-label={t("reattach.preview")}
        onLoadedMetadata={(event) => {
          if (!source.isCurrentCandidate(candidate.url)) return;
          const duration = event.currentTarget.duration;
          if (!Number.isFinite(duration) || duration < 0) { metadataFailed(); return; }
          source.recordCandidateMetadata(candidate.url, duration);
        }} onError={metadataFailed} />
      {!comparison && <p ref={readingRef} tabIndex={-1} role="status">{t("reattach.reading")}</p>}
      {comparison && metadata && <section className={comparison.hasWarning ? "video-match-result video-match-warning" : "video-match-result"}
        ref={resultRef} tabIndex={-1} aria-label={t("reattach.comparison")} aria-describedby="video-comparison-title">
        <h3 id="video-comparison-title">{comparison.hasWarning ? t("reattach.mismatch")
          : allMatch ? t("reattach.match") : t("reattach.unknown")}</h3>
        <p>{t("reattach.hint")}</p>
        <dl>
          <dt>{t("reattach.fileName", { result: t(`reattach.result.${comparison.fileName}`) })}</dt><dd>{expected.fileName || t("common.unknown")} → {candidate.metadata?.fileName}</dd>
          <dt>{t("reattach.fileSize", { result: t(`reattach.result.${comparison.fileSize}`) })}</dt><dd>{describe(expected.fileSize, "bytes")} → {describe(metadata.fileSize, "bytes")}</dd>
          <dt>{t("reattach.duration", { result: t(`reattach.result.${comparison.duration}`) })}</dt><dd>{describe(expected.duration, "seconds")} → {describe(metadata.duration, "seconds")}</dd>
        </dl>
        {comparison.eventTimestamps === "mismatch" && <p>{t("reattach.short")}</p>}
      </section>}
      <div className="reattachment-actions">
        <button type="button" onClick={() => { source.discardCandidate(); setError(""); inputRef.current?.click(); }}>{t("reattach.another")}</button>
        {comparison && <button className="button-primary" type="button" onClick={() => {
          if (candidate.metadata && source.isCurrentCandidate(candidate.url)) {
            onAttach(candidate.file, candidate.metadata);
          }
        }}>{comparison.hasWarning ? t("reattach.anyway") : t("reattach.continue")}</button>}
        <button type="button" onClick={() => { source.discardCandidate(); setError(""); }}>{t("common.cancel")}</button>
      </div>
    </>}
  </div>;
}
