import { diagnosticText } from "../i18n/diagnostics";
import { useTranslation } from "../i18n/useTranslation";
import type { ChangeEventHandler, Ref } from "react";
import type { MatchEvent } from "../types/event";
import type { MatchMarkSession, SessionVideoMetadata } from "../types/session";
import { VIDEO_FILE_ACCEPT } from "../utils/video";
import HowToUse from "./HowToUse";
import SessionImport from "./SessionImport";
import VideoReattachment from "./VideoReattachment";

type Props = {
  hasVideo: boolean;
  videoName: string;
  canResume: boolean;
  hasResumeTime: boolean;
  importedVideo: SessionVideoMetadata | null;
  events: readonly MatchEvent[];
  playerCount: number;
  exportError: string;
  resumeButtonRef: Ref<HTMLButtonElement>;
  onSelectVideo: ChangeEventHandler<HTMLInputElement>;
  onResume: () => void;
  onImportSession: (session: MatchMarkSession) => void;
  onReattachVideo: (file: File, metadata: SessionVideoMetadata) => void;
  onExportSession: () => void;
};

export default function VideoPicker({ hasVideo, videoName, canResume, hasResumeTime, importedVideo,
  events, playerCount, exportError, resumeButtonRef, onSelectVideo, onResume, onImportSession,
  onReattachVideo, onExportSession }: Props) {
  const { t } = useTranslation();
  return (
    <>
      {!hasVideo && <div className="landing-help"><HowToUse /></div>}
      <div className={hasVideo ? "video-picker panel video-picker-compact" : "video-picker panel"}>
        <div className="video-picker-copy">
          <p className="eyebrow">{hasVideo ? t("landing.matchVideo") : ""}</p>
          <h2>{hasVideo ? videoName : importedVideo ? t("landing.continueImported") : t("landing.choose")}</h2>
          <p>{hasVideo ? t("landing.local") : ""}</p>
          <p className="privacy-note" id="video-format-hint">{t("landing.format")}</p>
        </div>
        <div className="video-picker-actions">
          {canResume && (
            <button ref={resumeButtonRef} className="button-primary" type="button" onClick={onResume}>{t("landing.resume")}</button>
          )}
          {!importedVideo && <label className={hasResumeTime ? "file-button" : "file-button button-primary"}>
            <span>{hasVideo ? t("landing.change") : t("landing.select")}</span>
            <input type="file" accept={VIDEO_FILE_ACCEPT} aria-describedby="video-format-hint"
              aria-label={hasVideo ? t("landing.change") : t("landing.select")} disabled={importedVideo !== null} onChange={onSelectVideo} />
          </label>}
          {!hasVideo && <SessionImport onImport={onImportSession} />}
        </div>
        {!hasVideo && <p className="privacy-note">{t("landing.privacy")}</p>}
        {importedVideo && <div className="session-imported">
          <p>{t("landing.imported")}</p>
          <p>{t("landing.expected", { fileName: importedVideo.fileName })}</p>
          <p>{t("recovery.counts", { events: events.length, players: playerCount })}</p>
          {!hasVideo ? <VideoReattachment expected={importedVideo} events={events} onAttach={onReattachVideo} />
            : <p role="status">{t("landing.opening")}</p>}
          <button type="button" onClick={onExportSession}>{t("session.export")}</button>
          {exportError && <p className="error-message" role="alert">{diagnosticText(exportError, t)}</p>}
        </div>}
      </div>
    </>
  );
}
