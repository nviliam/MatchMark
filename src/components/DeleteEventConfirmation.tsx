import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef } from "react";
import type { MatchEvent } from "../types/event";
import { getEventLabel, formatTimestamp } from "../utils/events";

type Props = {
  event: MatchEvent | undefined;
  inPanel?: boolean;
  disabled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function DeleteEventConfirmation({ event, inPanel = false, disabled, onCancel, onConfirm }: Props) {
  const { t } = useTranslation();
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!disabled) cancelRef.current?.focus();
  }, [disabled]);

  return (
    <div className={inPanel ? "event-delete-confirmation" : "saved-event-summary"}
      id={inPanel ? "event-delete-confirmation" : undefined} role="group" aria-label={t("events.deleteConfirm")}>
      <strong>{t("events.deleteConfirm")}</strong>
      {event && <><span className="timestamp">{formatTimestamp(event.timestamp)}</span>
        <span>{getEventLabel(event.type, t)}</span></>}
      <div className="event-delete-actions">
        <button ref={cancelRef} type="button" disabled={disabled} onClick={onCancel}>{t("common.cancel")}</button>
        <button className="button-danger-confirm" type="button" disabled={disabled} onClick={onConfirm}>{t("common.delete")}</button>
      </div>
    </div>
  );
}
