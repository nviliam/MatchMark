import { english, type Translate } from "../i18n/translations.ts";
import type { Player } from "../types/player";

// An absent relationship is valid; an unresolved relationship is an unknown player.
export function formatEventPlayer(playerId: Player["id"] | undefined, players: readonly Player[], t: Translate = english): string {
  return playerId === undefined ? "" : formatPlayerLabel(players.find((player) => player.id === playerId), t);
}

// Resolve the player from the roster at the call site; labels never enter saved events.
export function formatPlayerLabel(player?: Pick<Player, "name"> & Partial<Pick<Player, "number">>, t: Translate = english): string {
  if (!player) return t("players.unknown");
  return player.number !== undefined && Number.isFinite(player.number)
    ? `#${player.number} ${player.name}`
    : player.name;
}
