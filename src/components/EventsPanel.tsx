import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef } from "react";
import type { MatchEvent } from "../types/event";
import type { Player } from "../types/player";
import { getEventLabel, isEventType, ORDERED_EVENT_TYPES } from "../config/eventDefinitions";
import type { EventTypeFilter, PlayerFilter } from "../utils/eventFiltering";
import { formatPlayerLabel } from "../utils/players";
import EventList from "./EventList";
import PanelCloseIcon from "./PanelCloseIcon";

type Props = {
  events: MatchEvent[];
  totalEventCount: number;
  selectedEventType: EventTypeFilter;
  onEventTypeChange: (type: EventTypeFilter) => void;
  players: readonly Player[];
  selectedPlayerId: PlayerFilter;
  onPlayerChange: (playerId: PlayerFilter) => void;
  onClose: () => void;
  onSeek: (timestamp: number) => void;
  onStartReview: () => void;
};

export default function EventsPanel({ events, totalEventCount, selectedEventType, onEventTypeChange,
  players, selectedPlayerId, onPlayerChange, onClose, onSeek, onStartReview }: Props) {
  const { t } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => { closeButtonRef.current?.focus(); }, []);

  return (
    <section className="events-panel" id="events-panel" role="dialog" aria-labelledby="events-panel-title">
      <header className="events-panel-header">
        <h2 id="events-panel-title">{t("nav.events")}{" "}<span className="events-count" role="status" aria-live="polite">· {events.length}</span></h2>
        <button className="panel-close-button" ref={closeButtonRef} type="button" aria-label={t("events.close")} onClick={onClose}>
          <PanelCloseIcon />
        </button>
      </header>
      <label className="events-filter">
        <span>{t("events.filterType")}</span>
        <select value={selectedEventType} onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "all" || isEventType(value)) onEventTypeChange(value);
        }}>
          <option value="all">{t("events.all")}</option>
          {ORDERED_EVENT_TYPES.map((type) => <option key={type} value={type}>{getEventLabel(type, t)}</option>)}
        </select>
      </label>
      <label className="events-filter">
        <span>{t("workflow.player")}</span>
        <select value={selectedPlayerId} onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "all") onPlayerChange("all");
          else {
            const player = players.find((entry) => String(entry.id) === value);
            if (player) onPlayerChange(player.id);
          }
        }}>
          <option value="all">{t("events.allPlayers")}</option>
          {players.map((player) => <option key={player.id} value={player.id}>{formatPlayerLabel(player, t)}</option>)}
        </select>
      </label>
      <div className="events-panel-content">
        {totalEventCount > 0 && events.length === 0
          ? <p className="events-empty">{t("events.noMatches")}</p>
          : <EventList players={players} events={events} disabled={false} onSeek={onSeek} />}
      </div>
      <div className="events-panel-footer">
        <button type="button" disabled={events.length === 0} onClick={onStartReview}>{t(events.length === 1 ? "events.reviewOne" : "events.reviewOther", { count: events.length })}
        </button>
      </div>
    </section>
  );
}
