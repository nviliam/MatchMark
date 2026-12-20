import { useTranslation } from "../i18n/useTranslation";
import type { Player } from "../types/player";
import type { MatchEvent } from "../types/event";
import { formatEventPlayer } from "../utils/players";
import { getEventLabel, formatEventDetails, formatTimestamp } from "../utils/events";

type Props = {
  players: readonly Player[];
  events: MatchEvent[];
  disabled: boolean;
  onSeek: (timestamp: number) => void;
  onRequestDelete: (eventId: number) => void;
  onRequestEdit: (eventId: number) => void;
  deletingEventId?: number | null;
  onDeleteButtonRef?: (eventId: number, button: HTMLButtonElement | null) => void;
  onEditButtonRef?: (eventId: number, button: HTMLButtonElement | null) => void;
};

export default function EventList({ players, events, disabled, onSeek, onRequestDelete,
  onRequestEdit, deletingEventId, onDeleteButtonRef, onEditButtonRef }: Props) {
  const { t } = useTranslation();
  if (events.length === 0) return <p className="events-empty">{t("events.empty")}</p>;

  return (
    <ul className="event-list" aria-label={t("events.saved")}>
      {events.map((event) => {
        const playerLabel = formatEventPlayer(event.playerId, players, t);
        return (
          <li key={event.id}>
            <button className="event-list-seek" type="button" disabled={disabled}
              onClick={() => { if (!disabled) onSeek(event.timestamp); }}>
              <span className="event-list-heading">
                <span className="timestamp">{formatTimestamp(event.timestamp)}</span>
                {playerLabel && <strong>{playerLabel}</strong>}
              </span>
              <span className="event-list-details">
                {formatEventDetails(event, t)}
              </span>
            </button>
            <div className="event-list-actions">
              <button className="event-edit-button" type="button" disabled={disabled}
                ref={button => onEditButtonRef?.(event.id, button)}
                aria-label={t("events.editLabel", { event: getEventLabel(event.type, t), time: formatTimestamp(event.timestamp) })}
                onClick={() => { if (!disabled) onRequestEdit(event.id); }}>{t("common.edit")}</button>
              <button className="event-delete-button" type="button" disabled={disabled}
                ref={button => onDeleteButtonRef?.(event.id, button)}
                aria-label={t("events.deleteLabel", { event: getEventLabel(event.type, t), time: formatTimestamp(event.timestamp) })}
                aria-expanded={deletingEventId === event.id}
                aria-controls={deletingEventId === event.id ? "event-delete-confirmation" : undefined}
                onClick={() => { if (!disabled) onRequestDelete(event.id); }}>{t("common.delete")}</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
