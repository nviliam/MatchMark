import { useRef, useState } from "react";
import { DEFAULT_PLAYERS } from "../data/players";
import type { EventDetails, MatchEvent } from "../types/event";
import type { Player } from "../types/player";
import type { MatchMarkSession, MatchMetadata } from "../types/session";
import { createEventDetails, createMatchEvent } from "../utils/events";
import { appendPlayer, removePlayer, updatePlayer as updateRosterPlayer, validatePlayerInput } from "../utils/roster";

export function useMatchSession() {
  const [players, setPlayers] = useState<Player[]>(() => DEFAULT_PLAYERS.map(player => ({ ...player })));
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const nextPlayerId = useRef(DEFAULT_PLAYERS.reduce((highest, player) => Math.max(highest, player.id), 0) + 1);
  const nextEventId = useRef(1);
  const matchMetadata = useRef<MatchMetadata>({});
  const sessionCreatedAt = useRef("");
  // Keep mutation targets current even when several commands run before React renders.
  const committedEvents = useRef(events);

  function commitEvents(next: MatchEvent[]): void {
    committedEvents.current = next;
    setEvents(next);
  }

  function addPlayer(name: string, number: string): boolean {
    const result = validatePlayerInput(name, number);
    if (!result.ok) return false;
    // Allocate outside the updater so React can replay the pure update safely.
    const id = nextPlayerId.current++;
    setPlayers(current => appendPlayer(current, result.value, id));
    return true;
  }

  function updatePlayer(id: Player["id"], name: string, number: string): boolean {
    if (!players.some(player => player.id === id)) return false;
    const result = validatePlayerInput(name, number);
    if (!result.ok) return false;
    setPlayers(current => updateRosterPlayer(current, id, result.value));
    return true;
  }

  function deletePlayer(id: Player["id"]): boolean {
    if (!players.some(player => player.id === id)) return false;
    setPlayers(current => removePlayer(current, id));
    return true;
  }

  function buildEvent(id: number, timestamp: number, playerId: number | undefined, details: EventDetails,
    target?: MatchEvent) {
    // Only the resolved stored event may retain its own historical player reference.
    if (playerId !== undefined && playerId !== target?.playerId && !players.some(player => player.id === playerId)) return null;
    const validated = createEventDetails(details.type,
      "outcome" in details ? details.outcome : "",
      "bodyPart" in details ? details.bodyPart : null,
      "description" in details ? details.description : "",
      "subtype" in details ? details.subtype : "");
    return validated && createMatchEvent(validated, { id, timestamp }, playerId);
  }

  function saveEvent(timestamp: number, playerId: number | undefined, details: EventDetails): boolean {
    const saved = buildEvent(nextEventId.current, timestamp, playerId, details);
    if (!saved) return false;
    nextEventId.current++;
    commitEvents([...committedEvents.current, saved]);
    return true;
  }

  function updateEvent(original: MatchEvent, playerId: number | undefined, details: EventDetails): boolean {
    const target = committedEvents.current.find(event => event.id === original.id);
    if (!target || details.type !== target.type) return false;
    const saved = buildEvent(target.id, target.timestamp, playerId, details, target);
    if (!saved) return false;
    commitEvents(committedEvents.current.map(event => event.id === target.id ? saved : event));
    return true;
  }

  function deleteEvent(id: MatchEvent["id"]): boolean {
    if (!committedEvents.current.some(event => event.id === id)) return false;
    commitEvents(committedEvents.current.filter(event => event.id !== id));
    return true;
  }

  function applyImportedSession(session: MatchMarkSession): void {
    commitEvents(session.events.map(event => ({ ...event })));
    setPlayers(session.players.map(player => ({ ...player })));
    nextPlayerId.current = session.nextPlayerId;
    nextEventId.current = session.nextEventId;
    sessionCreatedAt.current = session.createdAt;
    matchMetadata.current = { ...session.match };
  }

  function clearEvents(): void {
    // Playback failure clears history without changing the session metadata or allocators.
    commitEvents([]);
  }

  function resetAnalysisSession(createdAt: string): void {
    // A new normal video starts fresh event history but keeps the roster and its allocator.
    clearEvents();
    nextEventId.current = 1;
    matchMetadata.current = {};
    sessionCreatedAt.current = createdAt;
  }

  function getSessionData() {
    return {
      events, players, nextPlayerId: nextPlayerId.current, nextEventId: nextEventId.current,
      match: matchMetadata.current, createdAt: sessionCreatedAt.current,
    };
  }

  return {
    players, events, addPlayer, updatePlayer, deletePlayer, saveEvent, updateEvent, deleteEvent,
    applyImportedSession, clearEvents, resetAnalysisSession, getSessionData,
  };
}
