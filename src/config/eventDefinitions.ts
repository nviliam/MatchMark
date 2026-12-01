import type { TranslationKey } from "../i18n/en.ts";
import { english, type Translate } from "../i18n/translations.ts";
import type { EventType, MatchEvent } from "../types/event";

export type EventRail = "top" | "left" | "right";
export type EventCategory = "possession" | "defending" | "contest" | "other";
export type EventFieldId = "subtype" | "outcome" | "bodyPart" | "description";
export const CUSTOM_EVENT_DESCRIPTION_MAX_LENGTH = 160;
export type EventFieldOption<Value extends string> = Readonly<{ id: Value; labelKey: TranslationKey }>;

// Distribute over domain events so each field keeps its own exact option IDs.
type FieldsFor<Event> = Event extends MatchEvent ? {
  [Field in EventFieldId]: Field extends keyof Event ? Field extends "description" ? Readonly<{
    id: Field;
    type: "text";
    labelKey: TranslationKey;
    required: boolean;
    maxLength: number;
  }> : Readonly<{
    id: Field;
    type: "options";
    labelKey: TranslationKey;
    required: boolean;
    options: readonly EventFieldOption<Extract<Event[Field], string>>[];
  }> : never;
}[EventFieldId] : never;

export type EventFieldDefinition = FieldsFor<MatchEvent>;
export type EventDefinition<Type extends EventType = EventType> = Readonly<{
  id: Type;
  labelKey: TranslationKey;
  category: EventCategory;
  order: number;
  rail: EventRail;
  playerRequired: boolean;
  fields: readonly FieldsFor<Extract<MatchEvent, { type: Type }>>[];
}>;

const shotOutcome = {
  type: "options",
  id: "outcome", labelKey: "fields.outcome", required: true,
  options: [
    { id: "goal", labelKey: "events.goal" }, { id: "on-target", labelKey: "options.onTarget" },
    { id: "off-target", labelKey: "options.offTarget" }, { id: "blocked", labelKey: "options.blocked" },
  ],
} as const satisfies EventFieldDefinition;

const bodyPart = {
  type: "options",
  id: "bodyPart", labelKey: "fields.bodyPart", required: true,
  options: [{ id: "foot", labelKey: "options.foot" }, { id: "head", labelKey: "options.head" }, { id: "other", labelKey: "options.other" }],
} as const satisfies EventFieldDefinition;

const passOutcome = {
  type: "options",
  id: "outcome", labelKey: "fields.outcome", required: true,
  options: [{ id: "completed", labelKey: "options.completed" }, { id: "incomplete", labelKey: "options.incomplete" }],
} as const satisfies EventFieldDefinition;

const dribbleOutcome = {
  type: "options",
  id: "outcome", labelKey: "fields.outcome", required: true,
  options: [{ id: "successful", labelKey: "options.successful" }, { id: "unsuccessful", labelKey: "options.unsuccessful" }],
} as const satisfies EventFieldDefinition;

const contestOutcome = {
  type: "options",
  id: "outcome", labelKey: "fields.outcome", required: true,
  options: [{ id: "won", labelKey: "options.won" }, { id: "lost", labelKey: "options.lost" }],
} as const satisfies EventFieldDefinition;

const passSubtype = {
  type: "options", id: "subtype", labelKey: "fields.passType", required: true,
  options: [{ id: "regular", labelKey: "options.regular" }, { id: "key-pass", labelKey: "options.keyPass" }, { id: "long-ball", labelKey: "options.longBall" }],
} as const satisfies EventFieldDefinition;

const goalkeeperSubtype = {
  type: "options", id: "subtype", labelKey: "fields.goalkeeperType", required: true,
  options: [{ id: "save", labelKey: "options.goalkeeperSave" }, { id: "catch", labelKey: "options.catch" }],
} as const satisfies EventFieldDefinition;

// Keys are stable domain IDs. Changing a label never rewrites saved events.
export const EVENT_DEFINITIONS = {
  pass: { id: "pass", labelKey: "events.pass", category: "possession", order: 10, rail: "top", playerRequired: true, fields: [passSubtype, passOutcome] },
  shot: { id: "shot", labelKey: "events.shot", category: "possession", order: 20, rail: "top", playerRequired: true, fields: [shotOutcome, bodyPart] },
  cross: { id: "cross", labelKey: "events.cross", category: "possession", order: 30, rail: "top", playerRequired: true, fields: [passOutcome] },
  dribble: { id: "dribble", labelKey: "events.dribble", category: "possession", order: 40, rail: "top", playerRequired: true, fields: [dribbleOutcome] },
  "ball-control": { id: "ball-control", labelKey: "events.ballControl", category: "possession", order: 50, rail: "top", playerRequired: true, fields: [dribbleOutcome] },
  "ball-loss": { id: "ball-loss", labelKey: "events.ballLoss", category: "possession", order: 60, rail: "top", playerRequired: true, fields: [] },
  goal: { id: "goal", labelKey: "events.goal", category: "other", order: 70, rail: "left", playerRequired: true, fields: [] },
  chance: { id: "chance", labelKey: "events.chance", category: "other", order: 80, rail: "left", playerRequired: true, fields: [] },
  goalkeeper: { id: "goalkeeper", labelKey: "events.goalkeeper", category: "other", order: 90, rail: "left", playerRequired: true, fields: [goalkeeperSubtype] },
  custom: { id: "custom", labelKey: "events.custom", category: "other", order: 100, rail: "left", playerRequired: false,
    fields: [{ id: "description", type: "text", labelKey: "fields.description", required: true, maxLength: CUSTOM_EVENT_DESCRIPTION_MAX_LENGTH }] },
  tackle: { id: "tackle", labelKey: "events.tackle", category: "defending", order: 110, rail: "right", playerRequired: true, fields: [contestOutcome] },
  interception: { id: "interception", labelKey: "events.interception", category: "defending", order: 120, rail: "right", playerRequired: true, fields: [] },
  clearance: { id: "clearance", labelKey: "events.clearance", category: "defending", order: 130, rail: "right", playerRequired: true, fields: [] },
  "ball-recovery": { id: "ball-recovery", labelKey: "events.ballRecovery", category: "defending", order: 140, rail: "right", playerRequired: true, fields: [] },
  "aerial-duel": { id: "aerial-duel", labelKey: "events.aerialDuel", category: "contest", order: 150, rail: "right", playerRequired: true, fields: [contestOutcome] },
} as const satisfies { [Type in EventType]: EventDefinition<Type> };

export const ORDERED_EVENT_TYPES: readonly EventType[] = Object.freeze(
  Object.values(EVENT_DEFINITIONS).sort((a, b) => a.order - b.order).map((definition) => definition.id),
);

export function isEventType(value: string): value is EventType {
  return Object.hasOwn(EVENT_DEFINITIONS, value);
}

// Keep the strict domain model, but tolerate unknown IDs at the display boundary.
export function getEventDefinition(type: string): EventDefinition | undefined {
  return isEventType(type) ? EVENT_DEFINITIONS[type] : undefined;
}

export function getEventLabel(type: string, t: Translate = english): string {
  const definition = getEventDefinition(type);
  return t(definition?.labelKey ?? "events.unknown");
}

export function isEventFieldOption<Value extends string>(
  field: { readonly options: readonly EventFieldOption<Value>[] } | undefined,
  value: string,
): value is Value {
  return field?.options.some((option) => option.id === value) ?? false;
}

export function getEventFieldOptionLabel(field: Extract<EventFieldDefinition, { type: "options" }>, value: string | null | undefined, t: Translate = english): string | undefined {
  const option = field.options.find((option) => option.id === value);
  return option ? t(option.labelKey) : undefined;
}
