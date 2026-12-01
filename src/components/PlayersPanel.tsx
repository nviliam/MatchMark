import { diagnosticText } from "../i18n/diagnostics";
import { useTranslation } from "../i18n/useTranslation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Player } from "../types/player";
import type { MatchEvent } from "../types/event";
import { formatPlayerLabel } from "../utils/players";
import { getPlayerEventCount, PLAYER_NAME_MAX_LENGTH, validatePlayerInput } from "../utils/roster";
import PanelCloseIcon from "./PanelCloseIcon";

type Props = {
  players: readonly Player[];
  events: readonly MatchEvent[];
  onAdd: (name: string, number: string) => boolean;
  onUpdate: (id: Player["id"], name: string, number: string) => boolean;
  onDelete: (id: Player["id"]) => boolean;
  onClose: () => void;
};

export default function PlayersPanel({ players, events, onAdd, onUpdate, onDelete, onClose }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");
  const [editingPlayerId, setEditingPlayerId] = useState<Player["id"] | null>(null);
  const [deletingPlayerId, setDeletingPlayerId] = useState<Player["id"] | null>(null);
  const deletingPlayer = players.find((player) => player.id === deletingPlayerId);
  const referenceCount = deletingPlayerId === null ? 0 : getPlayerEventCount(events, deletingPlayerId);
  const mutationActive = editingPlayerId !== null || deletingPlayerId !== null;
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement | null>(null);
  const numberRef = useRef<HTMLInputElement | null>(null);
  const invalidField = error ? (validatePlayerInput(name, "").ok ? "number" : "name") : null;
  const validation = validatePlayerInput(name, number, t);
  const displayError = error ? (validation.ok ? diagnosticText(error, t) : validation.error) : "";

  useEffect(() => {
    // Focus after the error description and aria-invalid state have committed.
    if (invalidField === "name") nameRef.current?.focus();
    else if (invalidField === "number") numberRef.current?.focus();
  }, [invalidField, error]);

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    if (deletingPlayerId !== null) cancelDeleteRef.current?.focus();
  }, [deletingPlayerId]);

  const resetForm = useCallback(() => {
    setEditingPlayerId(null);
    setDeletingPlayerId(null);
    setName("");
    setNumber("");
    setError("");
    (nameRef.current ?? closeRef.current)?.focus();
  }, []);

  useEffect(() => {
    if (!mutationActive) return;
    function handleMutationEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat || event.isComposing || event.defaultPrevented
        || event.ctrlKey || event.altKey || event.metaKey) return;
      // Cancel Edit/Delete before the workspace's bubble-phase panel close.
      event.preventDefault();
      resetForm();
    }
    window.addEventListener("keydown", handleMutationEscape, true);
    return () => window.removeEventListener("keydown", handleMutationEscape, true);
  }, [mutationActive, resetForm]);

  function handleEdit(player: Player) {
    if (mutationActive) return;
    setEditingPlayerId(player.id);
    setName(player.name);
    setNumber(player.number === undefined ? "" : String(player.number));
    setError("");
    nameRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deletingPlayerId !== null) return;
    const result = validatePlayerInput(name, number);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const saved = editingPlayerId === null ? onAdd(name, number) : onUpdate(editingPlayerId, name, number);
    if (saved) resetForm();
  }

  function handleRequestDelete(id: Player["id"]) {
    if (mutationActive) return;
    setName("");
    setNumber("");
    setError("");
    setDeletingPlayerId(id);
  }

  function handleConfirmDelete() {
    if (editingPlayerId !== null || deletingPlayerId === null || !deletingPlayer) return;
    if (onDelete(deletingPlayerId)) resetForm();
  }

  return (
    <section className="players-panel" id="players-panel" role="dialog" aria-labelledby="players-panel-title">
      <header className="players-panel-header">
        <h2 id="players-panel-title">{t("nav.players")}</h2>
        <button ref={closeRef} className="panel-close-button" type="button" aria-label={t("players.close")} onClick={onClose}>
          <PanelCloseIcon />
        </button>
      </header>
      <div className="players-panel-content">
        {deletingPlayerId !== null ? (
          <div className="player-delete-confirmation" role="group" aria-labelledby="player-delete-title" aria-describedby="player-delete-warning">
            <h3 id="player-delete-title">{t("players.deleteTitle", { player: formatPlayerLabel(deletingPlayer, t) })}</h3>
            <p id="player-delete-warning">
              {referenceCount === 0 ? t("players.noReferences")
                : t(referenceCount === 1 ? "players.referenceOne" : "players.referenceOther", { count: referenceCount })}
            </p>
            <div className="player-form-actions">
              <button ref={cancelDeleteRef} type="button" onClick={resetForm}>{t("common.cancel")}</button>
              <button className="player-delete-confirm" type="button" disabled={!deletingPlayer} onClick={handleConfirmDelete}>{t("players.delete")}</button>
            </div>
          </div>
        ) : (
          <form className="add-player-form" aria-label={editingPlayerId === null ? t("players.add") : t("players.edit")} aria-describedby={error ? "add-player-error" : undefined}
            noValidate onSubmit={handleSubmit}>
            <h3>{editingPlayerId === null ? t("players.add") : t("players.edit")}</h3>
            <label>{t("players.name")}<input ref={nameRef} name="playerName" value={name} required maxLength={PLAYER_NAME_MAX_LENGTH}
                aria-invalid={invalidField === "name"} aria-describedby={invalidField === "name" ? "add-player-error" : undefined}
                onChange={(event) => { setName(event.currentTarget.value); setError(""); }} />
            </label>
            <label>{t("players.number")}{" "}<span className="optional-field">{t("players.optionalNumber")}</span>
              <input ref={numberRef} name="shirtNumber" value={number} inputMode="numeric"
                aria-invalid={invalidField === "number"} aria-describedby={invalidField === "number" ? "add-player-error" : undefined}
                onChange={(event) => { setNumber(event.currentTarget.value); setError(""); }} />
            </label>
            {error && <p className="player-form-error" id="add-player-error" role="alert">{displayError}</p>}
            <div className="player-form-actions">
              <button type="submit">{editingPlayerId === null ? t("players.add") : t("players.saveChanges")}</button>
              {editingPlayerId !== null && <button type="button" onClick={resetForm}>{t("common.cancel")}</button>}
            </div>
          </form>
        )}
        {players.length === 0 ? <p className="events-empty">{t("players.empty")}</p> : (
          <ul className="roster-list" aria-label={t("players.current")}>
            {players.map((player) => <li key={player.id}>
              <span>{formatPlayerLabel(player, t)}</span>
              <button type="button" className="player-edit-button" aria-label={t("players.editLabel", { player: formatPlayerLabel(player, t) })}
                disabled={mutationActive} onClick={() => handleEdit(player)}>{t("common.edit")}</button>
              <button type="button" className="player-delete-button" aria-label={t("players.deleteLabel", { player: formatPlayerLabel(player, t) })}
                disabled={mutationActive} onClick={() => handleRequestDelete(player.id)}>{t("common.delete")}</button>
            </li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
