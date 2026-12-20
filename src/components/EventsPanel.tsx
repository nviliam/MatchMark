import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef } from "react";
import type { MatchEvent } from "../types/event";
import type { Player } from "../types/player";
import { getEventLabel, isEventType, ORDERED_EVENT_TYPES } from "../config/eventDefinitions";
import type { EventTypeFilter, PlayerFilter } from "../utils/eventFiltering";
import { formatPlayerLabel } from "../utils/players";
import EventList from "./EventList";
import PanelCloseIcon from "./PanelCloseIcon";
import DeleteEventConfirmation from "./DeleteEventConfirmation";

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
  disabled: boolean;
  deletingEventId: number | null;
  deletingEvent: MatchEvent | undefined;
  onRequestDelete: (eventId: number) => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onRequestEdit: (eventId: number) => void;
  editFocusIds: readonly number[] | null;
  onEditFocusHandled: () => void;
};

export default function EventsPanel({ events, totalEventCount, selectedEventType, onEventTypeChange,
  players, selectedPlayerId, onPlayerChange, onClose, onSeek, onStartReview, disabled = false,
  deletingEventId = null, deletingEvent, onRequestDelete, onCancelDelete, onConfirmDelete,
  onRequestEdit, editFocusIds = null, onEditFocusHandled }: Props) {
  const { t } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const deleteButtons = useRef(new Map<number, HTMLButtonElement>());
  const editButtons = useRef(new Map<number, HTMLButtonElement>());
  const initialEditFocus = useRef(editFocusIds);
  const returnFocus = useRef<{ id: number; candidates: number[] } | null>(null);
  const blocked = disabled || deletingEventId !== null;

  useEffect(() => { if (!initialEditFocus.current) closeButtonRef.current?.focus(); }, []);
  useEffect(() => {
    if (!editFocusIds || blocked) return;
    const id = editFocusIds.find(id => events.some(event => event.id === id) && editButtons.current.has(id));
    const target = id === undefined ? closeButtonRef.current : editButtons.current.get(id);
    target?.focus();
    onEditFocusHandled();
  }, [editFocusIds, blocked, events, onEditFocusHandled]);
  useEffect(() => {
    if (deletingEventId !== null) {
      if (returnFocus.current?.id !== deletingEventId) {
        const index = events.findIndex(event => event.id === deletingEventId);
        returnFocus.current = { id: deletingEventId, candidates: [deletingEventId,
          ...events.slice(index + 1).map(event => event.id),
          ...events.slice(0, Math.max(0, index)).reverse().map(event => event.id)] };
      }
    } else if (returnFocus.current && !disabled) {
      const id = returnFocus.current.candidates.find(id => events.some(event => event.id === id) && deleteButtons.current.has(id));
      const target = id === undefined ? closeButtonRef.current : deleteButtons.current.get(id);
      target?.focus();
      returnFocus.current = null;
    }
  }, [deletingEventId, events, disabled]);

  return (
    <section className="events-panel" id="events-panel" role="dialog" aria-labelledby="events-panel-title">
      <header className="events-panel-header">
        <h2 id="events-panel-title">{t("nav.events")}{" "}<span className="events-count" role="status" aria-live="polite">· {events.length}</span></h2>
        <button className="panel-close-button" ref={closeButtonRef} type="button" disabled={blocked}
          aria-label={t("events.close")} onClick={() => { if (!blocked) onClose(); }}>
          <PanelCloseIcon />
        </button>
      </header>
      <label className="events-filter">
        <span>{t("events.filterType")}</span>
        <select value={selectedEventType} disabled={blocked} onChange={(event) => {
          if (blocked) return;
          const value = event.currentTarget.value;
          if (value === "all" || isEventType(value)) onEventTypeChange(value);
        }}>
          <option value="all">{t("events.all")}</option>
          {ORDERED_EVENT_TYPES.map((type) => <option key={type} value={type}>{getEventLabel(type, t)}</option>)}
        </select>
      </label>
      <label className="events-filter">
        <span>{t("workflow.player")}</span>
        <select value={selectedPlayerId} disabled={blocked} onChange={(event) => {
          if (blocked) return;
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
        {deletingEventId !== null && <DeleteEventConfirmation inPanel event={deletingEvent} disabled={disabled}
          onCancel={onCancelDelete} onConfirm={onConfirmDelete} />}
        {totalEventCount > 0 && events.length === 0
          ? <p className="events-empty">{t("events.noMatches")}</p>
          : <EventList players={players} events={events} disabled={blocked} onSeek={onSeek}
            onRequestDelete={onRequestDelete} onRequestEdit={onRequestEdit} deletingEventId={deletingEventId}
            onEditButtonRef={(id, button) => {
              if (button) editButtons.current.set(id, button);
              else editButtons.current.delete(id);
            }}
            onDeleteButtonRef={(id, button) => {
              if (button) deleteButtons.current.set(id, button);
              else deleteButtons.current.delete(id);
            }} />}
      </div>
      <div className="events-panel-footer">
        <button type="button" disabled={blocked || events.length === 0}
          onClick={() => { if (!blocked) onStartReview(); }}>{t(events.length === 1 ? "events.reviewOne" : "events.reviewOther", { count: events.length })}
        </button>
      </div>
    </section>
  );
}
