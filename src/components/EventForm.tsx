import { useTranslation } from "../i18n/useTranslation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Player } from "../types/player";
import { formatPlayerLabel } from "../utils/players";
import type { BodyPart, EventDetails, MatchEvent, PendingEvent } from "../types/event";
import { createEventDetails, formatEventDetails, formatTimestamp, validateEventText } from "../utils/events";
import { EVENT_DEFINITIONS, isEventFieldOption, type EventDefinition, type EventFieldDefinition, type EventFieldId } from "../config/eventDefinitions";

type Props = {
  players: readonly Player[];
  pending: PendingEvent;
  initialEvent?: MatchEvent;
  saveError?: string;
  disabled: boolean;
  onSave: (playerId: number | undefined, details: EventDetails) => void;
  onCancel: () => void;
};

type Step = EventFieldId | "player" | "review";
type Outcome = Extract<MatchEvent, { outcome: string }>["outcome"];
type Subtype = Extract<MatchEvent, { subtype: string }>["subtype"];

export default function EventForm({ players, pending, initialEvent, saveError, disabled, onSave, onCancel }: Props) {
  const { t } = useTranslation();
  const definition: EventDefinition = EVENT_DEFINITIONS[pending.type];
  const steps: Step[] = definition.fields.map((field) => field.id);
  steps.push("player", "review");
  const [playerId, setPlayerId] = useState<number | null>(initialEvent?.playerId ?? null);
  const [outcome, setOutcome] = useState<Outcome | "">(initialEvent && "outcome" in initialEvent ? initialEvent.outcome : "");
  const [subtype, setSubtype] = useState<Subtype | "">(initialEvent && "subtype" in initialEvent ? initialEvent.subtype : "");
  const [bodyPart, setBodyPart] = useState<BodyPart | null>(initialEvent && "bodyPart" in initialEvent ? initialEvent.bodyPart : null);
  const [description, setDescription] = useState(initialEvent && "description" in initialEvent ? initialEvent.description : "");
  const [stepIndex, setStepIndex] = useState(initialEvent ? steps.length - 1 : 0);
  const stepRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const errorRef = useRef<HTMLSpanElement | null>(null);
  const step = steps[stepIndex];
  const field = definition.fields.find((entry) => entry.id === step);
  const stepLabel = (field ? t(field.labelKey) : undefined) ?? (step === "player" ? (definition.playerRequired ? t("workflow.player") : t("workflow.optionalPlayer")) : t("workflow.review"));
  const details = createEventDetails(pending.type, outcome, bodyPart, description, subtype);
  const textValidation = field?.type === "text" ? validateEventText(field, description, t) : undefined;
  const player = players.find((entry) => entry.id === playerId);
  const historicalPlayerId = initialEvent?.playerId !== undefined && Number.isSafeInteger(initialEvent.playerId)
    && initialEvent.playerId > 0 && !players.some(entry => entry.id === initialEvent.playerId) ? initialEvent.playerId : undefined;
  const isHistoricalPlayer = playerId !== null && playerId === historicalPlayerId;
  const isPlayerValid = playerId === null ? !definition.playerRequired : player !== undefined || isHistoricalPlayer;
  const summary = [
    formatEventDetails({ type: pending.type, subtype, outcome, bodyPart, description }, t),
    playerId !== null && (isHistoricalPlayer ? t("workflow.previousPlayer") : formatPlayerLabel(player, t)),
  ].filter(Boolean).join(" · ");
  const canSave = !disabled && step === "review" && isPlayerValid && details !== null;
  const saveEvent = useCallback(() => {
    if (canSave && details) onSave(playerId ?? undefined, details);
  }, [canSave, details, onSave, playerId]);

  useEffect(() => {
    if (!canSave) return;
    function handleSaveKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)
        || event.altKey || event.shiftKey || event.repeat || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      saveEvent();
    }
    window.addEventListener("keydown", handleSaveKey);
    return () => window.removeEventListener("keydown", handleSaveKey);
  }, [canSave, saveEvent]);

  useEffect(() => {
    if (!disabled) {
      if (step === "description") textRef.current?.focus();
      else stepRef.current?.focus();
    }
  }, [step, disabled]);
  useEffect(() => { if (saveError && !disabled) errorRef.current?.focus(); }, [saveError, disabled]);

  function advance() {
    setStepIndex((index) => Math.min(index + 1, steps.length - 1));
  }

  function selectFieldOption(field: EventFieldDefinition, value: string) {
    if (field.id === "outcome" && isEventFieldOption(field, value)) setOutcome(value);
    else if (field.id === "subtype" && isEventFieldOption(field, value)) setSubtype(value);
    else if (field.id === "bodyPart" && isEventFieldOption(field, value)) setBodyPart(value);
    else return;
    advance();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveEvent();
  }

  return (
    <form className="event-form event-workflow panel" aria-label={t("workflow.details")} onSubmit={handleSubmit}>
      <div className="workflow-summary" title={summary}>
        {initialEvent && <span className="workflow-step-label">{t("workflow.editing")}</span>}
        <span className="timestamp">{formatTimestamp(pending.timestamp)}</span>
        <span className="workflow-summary-text">{summary}</span>
      </div>
      <div className="workflow-step" key={step} ref={stepRef} tabIndex={-1}
        role="group" aria-label={stepLabel}>
        <span className="workflow-step-label">{stepLabel}</span>
        {field?.type === "options" && field.options.map((option) => (
          <button key={option.id} type="button" disabled={disabled}
            aria-pressed={(field.id === "outcome" ? outcome : field.id === "subtype" ? subtype : bodyPart) === option.id}
            onClick={() => selectFieldOption(field, option.id)}>
            {t(option.labelKey)}
          </button>
        ))}
        {field?.type === "text" && (
          <>
            <label className="workflow-text-field">
              <span className="visually-hidden">{t(field.labelKey)}</span>
              <textarea ref={textRef} name={field.id} value={description} rows={2} maxLength={field.maxLength}
                required={field.required} disabled={disabled} aria-describedby="event-text-hint"
                aria-invalid={description.length > 0 && !textValidation?.ok}
                onChange={(event) => setDescription(event.currentTarget.value)} />
            </label>
            <span className="workflow-text-hint" id="event-text-hint" aria-live="polite">
              {description.length > 0 && textValidation && !textValidation.ok
                ? textValidation.error : `${description.length}/${field.maxLength}${field.required ? t("workflow.required") : ""}`}
            </span>
            <button type="button" disabled={disabled || !textValidation?.ok} onClick={advance}>{t("common.next")}</button>
          </>
        )}
        {step === "player" && !definition.playerRequired && (
          <button type="button" disabled={disabled} aria-pressed={playerId === null}
            onClick={() => { setPlayerId(null); advance(); }}>{t("workflow.noPlayer")}</button>
        )}
        {step === "player" && historicalPlayerId !== undefined && (
          <button type="button" disabled={disabled} aria-pressed={isHistoricalPlayer}
            onClick={() => { setPlayerId(historicalPlayerId); advance(); }}>{t("workflow.previousPlayer")}</button>
        )}
        {step === "player" && players.length === 0 && definition.playerRequired && historicalPlayerId === undefined && (
          <span role="status">{t("workflow.noPlayers")}</span>
        )}
        {step === "player" && players.map((entry) => (
          <button key={entry.id} type="button" disabled={disabled} aria-pressed={playerId === entry.id}
            onClick={() => { setPlayerId(entry.id); advance(); }}>
            {formatPlayerLabel(entry, t)}
          </button>
        ))}
      </div>
      {saveError && <span className="workflow-save-error" role="alert" tabIndex={-1} ref={errorRef}>{saveError}</span>}
      <div className="event-form-actions">
        {stepIndex > 0 && (
          <button type="button" disabled={disabled} onClick={() => setStepIndex((index) => index - 1)}>{t("common.back")}</button>
        )}
        <button type="button" disabled={disabled} onClick={onCancel}>{t("common.cancel")}</button>
        {step === "review" && (
          <button className="button-primary" type="submit" disabled={!canSave}
            title={t("workflow.saveHint")} aria-keyshortcuts="Control+Enter Meta+Enter">{t("common.save")}</button>
        )}
      </div>
    </form>
  );
}
