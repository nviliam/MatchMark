import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef } from "react";
import type { MatchEvent } from "../types/event";
import type { Player } from "../types/player";
import { formatEventPlayer } from "../utils/players";
import LanguageSwitcher from "./LanguageSwitcher";
import { formatEventDetails, formatTimestamp } from "../utils/events";

type Props = {
  players: readonly Player[];
  event: MatchEvent;
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  onExit: () => void;
};

export default function ReviewControls({ players, event, index, total, onPrevious, onNext, onExit }: Props) {
  const { t } = useTranslation();
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const playerLabel = formatEventPlayer(event.playerId, players, t);

  useEffect(() => { controlsRef.current?.focus(); }, []);

  return (
    <div className="review-controls" role="group" aria-label={t("review.group")} ref={controlsRef} tabIndex={-1}>
      <strong className="saved-event-label">{t("review.label")}</strong>
      <LanguageSwitcher />
      <button type="button" disabled={index <= 0} onClick={onPrevious}>{t("review.previous")}</button>
      <span className="review-position" role="status" aria-live="polite">{index + 1} / {total}</span>
      <button type="button" disabled={index >= total - 1} onClick={onNext}>{t("common.next")}</button>
      <span className="timestamp">{formatTimestamp(event.timestamp)}</span>
      {playerLabel && <span>{playerLabel}</span>}
      <span className="event-summary-text" title={formatEventDetails(event, t)}>{formatEventDetails(event, t)}</span>
      <button className="review-exit" type="button" onClick={onExit}>{t("review.exit")}</button>
    </div>
  );
}
