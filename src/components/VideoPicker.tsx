import { useTranslation } from "../i18n/useTranslation";
import type { ChangeEventHandler } from "react";
import type { MatchMarkSession } from "../types/session";
import { VIDEO_FILE_ACCEPT } from "../utils/video";
import HowToUse from "./HowToUse";
import SessionImport from "./SessionImport";

type Props = {
  isPreparingVideo?: boolean;
  onSelectVideo: ChangeEventHandler<HTMLInputElement>;
  onImportSession: (session: MatchMarkSession) => void;
};

export default function VideoPicker({ isPreparingVideo = false, onSelectVideo, onImportSession }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <div className="landing-help"><HowToUse /></div>
      <div className="video-picker panel">
        <div className="video-picker-copy">
          <h2>{t("landing.choose")}</h2>
          <p className="privacy-note" id="video-format-hint">{t("landing.format")}</p>
        </div>
        <div className="video-picker-actions">
          <label className="file-button button-primary">
            <span>{t("landing.select")}</span>
            <input type="file" accept={VIDEO_FILE_ACCEPT} aria-describedby="video-format-hint"
              aria-label={t("landing.select")} onChange={onSelectVideo} />
          </label>
          {!isPreparingVideo && <SessionImport onImport={onImportSession} />}
        </div>
        <p className="privacy-note">{t("landing.privacy")}</p>
      </div>
    </>
  );
}
