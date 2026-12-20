import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness } from "./helpers/componentHarness.mjs";

function setup() {
  const h = createHarness(), ctx = h.context();
  const { useMatchSession } = h.load("src/hooks/useMatchSession.ts");
  let session;
  const update = () => session = h.render(useMatchSession, {}, ctx);
  update();
  return { h, update, get session() { return session; } };
}

function importEvents(s, events, nextEventId, players = s.session.players) {
  const { createSessionSnapshot } = s.h.load("src/utils/session.ts");
  const { validateSession } = s.h.load("src/utils/sessionImport.ts");
  const snapshot = createSessionSnapshot({
    events, players, nextEventId,
    nextPlayerId: Math.max(0, ...players.map(player => player.id), ...events.map(event => event.playerId ?? 0)) + 1,
    match: {}, createdAt: "2026-12-19T10:00:00Z", exportedAt: "2026-12-19T11:00:00Z",
    video: { fileName: "match.mp4", fileSize: 123, duration: 1000 },
  });
  const result = validateSession(snapshot);
  assert(result.valid);
  s.session.applyImportedSession(result.session); s.update();
}

test("session player CRUD validates input and never reuses deleted IDs", () => {
  const s = setup(), initialId = s.session.getSessionData().nextPlayerId;
  assert.equal(s.session.addPlayer(" ", ""), false);
  assert.equal(s.session.getSessionData().nextPlayerId, initialId);
  assert(s.session.addPlayer(" New player ", "18")); s.update();
  const added = s.session.players.at(-1);
  assert.equal(added.id, initialId);
  assert.equal(added.name, "New player");
  assert.equal(s.session.updatePlayer(added.id, "", ""), false);
  assert(s.session.updatePlayer(added.id, "Edited", "")); s.update();
  assert.equal(s.session.players.at(-1).id, initialId);
  assert.equal(s.session.players.at(-1).name, "Edited");
  assert.equal(s.session.players.at(-1).number, undefined);
  assert(s.session.deletePlayer(initialId)); s.update();
  assert.equal(s.session.deletePlayer(initialId), false);
  assert(s.session.addPlayer("Next", "")); s.update();
  assert.equal(s.session.players.at(-1).id, initialId + 1);
});

test("session event CRUD preserves edit identity and allocates only successful creates", () => {
  const s = setup(), playerId = s.session.players[0].id;
  assert.equal(s.session.saveEvent(12.5, undefined, { type: "goal" }), false);
  assert.equal(s.session.saveEvent(12.5, 999, { type: "goal" }), false);
  assert.equal(s.session.getSessionData().nextEventId, 1);
  assert(s.session.saveEvent(12.5, playerId, { type: "shot", outcome: "on-target", bodyPart: "foot" })); s.update();
  const original = s.session.events[0];
  assert(s.session.updateEvent(original, playerId, { type: "shot", outcome: "goal", bodyPart: "head" })); s.update();
  assert.equal(s.session.events[0].id, 1);
  assert.equal(s.session.events[0].timestamp, 12.5);
  assert.equal(s.session.events[0].outcome, "goal");
  assert.equal(s.session.events[0].bodyPart, "head");
  assert.equal(original.outcome, "on-target");
  assert.equal(s.session.getSessionData().nextEventId, 2);
  s.session.deleteEvent(1); s.update();
  assert.equal(s.session.events.length, 0);
  assert(s.session.saveEvent(20, undefined, { type: "custom", description: "Next" })); s.update();
  assert.equal(s.session.events[0].id, 2);
});

test("editing a non-latest event resolves canonical identity and time by ID and preserves other objects", () => {
  const s = setup(), [firstPlayer, secondPlayer] = s.session.players;
  for (const timestamp of [442.38123456789, 500, 600]) {
    assert(s.session.saveEvent(timestamp, firstPlayer.id, { type: "pass", subtype: "regular", outcome: "completed" }));
    s.update();
  }
  const before = s.session.events, snapshot = JSON.stringify(before), nextId = s.session.getSessionData().nextEventId;
  before.forEach(Object.freeze); Object.freeze(before);
  // Only the ID is trustworthy: the caller's other fields may be stale or incorrect.
  const caller = { ...before[0], timestamp: 999, type: "goal", playerId: 999 };
  assert.equal(s.session.updateEvent(caller, secondPlayer.id, { type: "pass", subtype: "key-pass", outcome: "incomplete" }), true);
  s.update();
  const after = s.session.events;
  assert.notEqual(after, before); assert.notEqual(after[0], before[0]);
  assert.equal(after[0].id, 1);
  assert.equal(after[0].timestamp, before[0].timestamp);
  assert.equal(after[0].type, "pass");
  assert.equal(after[0].playerId, secondPlayer.id);
  assert.equal(after[0].subtype, "key-pass"); assert.equal(after[0].outcome, "incomplete");
  assert.equal(after[1], before[1]); assert.equal(after[2], before[2]);
  assert.equal(s.session.getSessionData().nextEventId, nextId);
  assert.equal(JSON.stringify(before), snapshot);
});

test("deleting a non-latest event preserves remaining identities and the allocator", () => {
  const s = setup(), playerId = s.session.players[0].id;
  for (const timestamp of [1, 2, 3]) {
    assert(s.session.saveEvent(timestamp, playerId, { type: "goal" })); s.update();
  }
  const before = s.session.events, snapshot = JSON.stringify(before), nextId = s.session.getSessionData().nextEventId;
  before.forEach(Object.freeze); Object.freeze(before);
  assert.equal(s.session.deleteEvent(1), true); s.update();
  assert.deepEqual(Array.from(s.session.events, event => event.id), [2, 3]);
  assert.equal(s.session.events[0], before[1]); assert.equal(s.session.events[1], before[2]);
  assert.equal(s.session.getSessionData().nextEventId, nextId);
  assert.equal(JSON.stringify(before), snapshot);
});

test("deleting a middle event never reuses its ID on the next save", () => {
  const s = setup(), playerId = s.session.players[0].id;
  for (const timestamp of [1, 2, 3]) {
    assert(s.session.saveEvent(timestamp, playerId, { type: "goal" })); s.update();
  }
  assert.equal(s.session.getSessionData().nextEventId, 4);
  assert(s.session.deleteEvent(2)); s.update();
  assert.equal(s.session.getSessionData().nextEventId, 4);
  assert(s.session.saveEvent(4, playerId, { type: "goal" })); s.update();
  assert.deepEqual(Array.from(s.session.events, event => event.id), [1, 3, 4]);
  assert.equal(s.session.getSessionData().nextEventId, 5);
});

test("imported sparse IDs are updated and deleted by ID, never by position", () => {
  const s = setup(), playerId = s.session.players[0].id;
  importEvents(s, [2, 7, 11].map(id => ({ id, timestamp: id + 0.381, type: "shot", playerId, outcome: "on-target", bodyPart: "foot" })), 12);
  const before = s.session.events;
  assert(s.session.updateEvent({ ...before[1], timestamp: 999 }, playerId, { type: "shot", outcome: "goal", bodyPart: "head" }));
  s.update();
  assert.equal(s.session.events[0], before[0]); assert.equal(s.session.events[2], before[2]);
  assert.equal(s.session.events[1].id, 7); assert.equal(s.session.events[1].timestamp, before[1].timestamp);
  assert.equal(s.session.events[1].type, "shot"); assert.equal(s.session.events[1].outcome, "goal");
  assert.equal(s.session.getSessionData().nextEventId, 12);
  assert(s.session.deleteEvent(7)); s.update();
  assert.deepEqual(Array.from(s.session.events, event => event.id), [2, 11]);
  assert.equal(s.session.getSessionData().nextEventId, 12);
  assert(s.session.saveEvent(15, playerId, { type: "goal" })); s.update();
  assert.equal(s.session.events.at(-1).id, 12);
});

test("missing update and delete targets reject without changing the array or allocator", () => {
  const s = setup(), playerId = s.session.players[0].id;
  for (const populated of [false, true]) {
    if (populated) { assert(s.session.saveEvent(1.381, playerId, { type: "goal" })); s.update(); }
    const before = s.session.events, nextId = s.session.getSessionData().nextEventId;
    Object.freeze(before);
    assert.equal(s.session.updateEvent({ id: 999, timestamp: 1, type: "goal", playerId }, playerId, { type: "goal" }), false);
    s.update();
    assert.equal(s.session.events, before);
    assert.equal(s.session.deleteEvent(999), false); s.update();
    assert.equal(s.session.events, before);
    assert.equal(s.session.getSessionData().nextEventId, nextId);
  }
});

test("batched commands and retained callbacks cannot update or delete an already removed target", () => {
  const s = setup(), playerId = s.session.players[0].id;
  assert(s.session.saveEvent(1.381, playerId, { type: "goal" })); s.update();
  const original = s.session.events[0], retained = s.session;
  assert.equal(retained.deleteEvent(original.id), true);
  assert.equal(retained.deleteEvent(original.id), false);
  assert.equal(retained.updateEvent(original, playerId, { type: "goal" }), false);
  // A save in the same batch must append to the post-delete collection.
  assert(retained.saveEvent(2.381, playerId, { type: "goal" })); s.update();
  assert.deepEqual(Array.from(s.session.events, event => event.id), [2]);
  const before = s.session.events;
  assert.equal(retained.updateEvent(original, playerId, { type: "goal" }), false);
  assert.equal(retained.deleteEvent(original.id), false); s.update();
  assert.equal(s.session.events, before);
  assert.equal(s.session.getSessionData().nextEventId, 3);
});

test("batched event creation and update retain every accepted command", () => {
  const s = setup(), playerId = s.session.players[0].id;
  assert(s.session.saveEvent(1.381, playerId, { type: "pass", subtype: "regular", outcome: "completed" }));
  assert(s.session.saveEvent(2.381, playerId, { type: "goal" }));
  const original = { id: 1, timestamp: 999, type: "pass", playerId, subtype: "regular", outcome: "completed" };
  assert(s.session.updateEvent(original, playerId, { type: "pass", subtype: "long-ball", outcome: "incomplete" })); s.update();
  assert.deepEqual(Array.from(s.session.events, event => event.id), [1, 2]);
  assert.equal(s.session.events[0].timestamp, 1.381);
  assert.equal(s.session.events[0].subtype, "long-ball");
  assert.equal(s.session.getSessionData().nextEventId, 3);
});

test("cleared, reset and imported collections replace mutation targets, including for retained callbacks", () => {
  const s = setup(), playerId = s.session.players[0].id;
  assert(s.session.saveEvent(1.381, playerId, { type: "goal" })); s.update();
  const retained = s.session, original = s.session.events[0];
  for (const clear of [() => s.session.clearEvents(), () => s.session.resetAnalysisSession("new session")]) {
    clear();
    assert.equal(retained.updateEvent(original, playerId, { type: "goal" }), false);
    assert.equal(retained.deleteEvent(original.id), false); s.update();
  }
  importEvents(s, [{ id: 1, timestamp: 999.381, type: "shot", playerId, outcome: "on-target", bodyPart: "foot" }], 12);
  const before = s.session.events;
  assert.equal(retained.updateEvent(original, playerId, { type: "goal" }), false); s.update();
  assert.equal(s.session.events, before);
  assert.equal(retained.updateEvent(original, playerId, { type: "shot", outcome: "goal", bodyPart: "head" }), true); s.update();
  assert.equal(s.session.events[0].timestamp, 999.381);
  assert.equal(s.session.events[0].type, "shot");
  assert.equal(s.session.getSessionData().nextEventId, 12);
});

const eventEdits = [
  [{ type: "pass", subtype: "regular", outcome: "completed" }, { type: "pass", subtype: "long-ball", outcome: "incomplete" }],
  [{ type: "shot", outcome: "on-target", bodyPart: "foot" }, { type: "shot", outcome: "goal", bodyPart: "head" }],
  [{ type: "cross", outcome: "completed" }, { type: "cross", outcome: "incomplete" }],
  [{ type: "dribble", outcome: "successful" }, { type: "dribble", outcome: "unsuccessful" }],
  [{ type: "ball-control", outcome: "successful" }, { type: "ball-control", outcome: "unsuccessful" }],
  [{ type: "ball-loss" }, { type: "ball-loss" }],
  [{ type: "custom", description: "Original" }, { type: "custom", description: "Edited" }],
  [{ type: "goalkeeper", subtype: "save" }, { type: "goalkeeper", subtype: "catch" }],
  [{ type: "chance" }, { type: "chance" }],
  [{ type: "goal" }, { type: "goal" }],
  [{ type: "tackle", outcome: "won" }, { type: "tackle", outcome: "lost" }],
  [{ type: "interception" }, { type: "interception" }],
  [{ type: "clearance" }, { type: "clearance" }],
  [{ type: "ball-recovery" }, { type: "ball-recovery" }],
  [{ type: "aerial-duel", outcome: "won" }, { type: "aerial-duel", outcome: "lost" }],
];

for (const [initial, edited] of eventEdits) {
  test(`${initial.type} domain edit preserves ID, precise timestamp, type and allocator`, () => {
    const s = setup(), [firstPlayer, secondPlayer] = s.session.players, timestamp = 442.38123456789;
    assert(s.session.saveEvent(timestamp, firstPlayer.id, initial)); s.update();
    const original = Object.freeze(s.session.events[0]), nextId = s.session.getSessionData().nextEventId;
    const otherType = initial.type === "goal" ? { type: "chance" } : { type: "goal" };
    const before = s.session.events;
    assert.equal(s.session.updateEvent(original, secondPlayer.id, otherType), false); s.update();
    assert.equal(s.session.events, before);
    assert.equal(s.session.getSessionData().nextEventId, nextId);
    assert(s.session.updateEvent({ ...original, timestamp: 999 }, secondPlayer.id, edited)); s.update();
    assert.deepEqual(JSON.parse(JSON.stringify(s.session.events[0])), {
      ...edited, id: original.id, timestamp, playerId: secondPlayer.id,
    });
    assert.equal(s.session.getSessionData().nextEventId, nextId);
    assert.equal(original.playerId, firstPlayer.id);
  });
}

test("invalid edited details use existing validation and leave committed state unchanged", () => {
  const s = setup(), playerId = s.session.players[0].id;
  for (const [initial, invalid] of [
    [{ type: "pass", subtype: "regular", outcome: "completed" }, { type: "pass", subtype: "invalid", outcome: "completed" }],
    [{ type: "pass", subtype: "regular", outcome: "completed" }, { type: "pass", subtype: "regular", outcome: "invalid" }],
    [{ type: "shot", outcome: "goal", bodyPart: "foot" }, { type: "shot", outcome: "invalid", bodyPart: "foot" }],
    [{ type: "goalkeeper", subtype: "save" }, { type: "goalkeeper", subtype: "invalid" }],
    [{ type: "tackle", outcome: "won" }, { type: "tackle", outcome: "invalid" }],
  ]) {
    assert(s.session.saveEvent(1.381, playerId, initial)); s.update();
    const before = s.session.events, nextId = s.session.getSessionData().nextEventId;
    assert.equal(s.session.updateEvent(before.at(-1), playerId, invalid), false); s.update();
    assert.equal(s.session.events, before);
    assert.equal(s.session.getSessionData().nextEventId, nextId);
  }
});

test("editing a goal-scoring Shot keeps it a Shot and rejects conversion to standalone Goal", () => {
  const s = setup(), playerId = s.session.players[0].id;
  assert(s.session.saveEvent(442.381, playerId, { type: "shot", outcome: "goal", bodyPart: "foot" })); s.update();
  const before = s.session.events, original = before[0];
  assert.equal(s.session.updateEvent(original, playerId, { type: "goal" }), false); s.update();
  assert.equal(s.session.events, before);
  assert(s.session.updateEvent(original, playerId, { type: "shot", outcome: "goal", bodyPart: "head" })); s.update();
  assert.equal(s.session.events[0].type, "shot");
  assert.equal(s.session.events[0].outcome, "goal");
  assert.equal(s.session.events[0].bodyPart, "head");
  assert.equal(s.session.events[0].id, original.id);
  assert.equal(s.session.events[0].timestamp, original.timestamp);
  assert.equal(s.session.getSessionData().nextEventId, 2);
});

test("edited and deleted sparse history roundtrips through the unchanged session and recovery schemas", () => {
  const s = setup(), playerId = s.session.players[0].id;
  const { SESSION_SCHEMA_VERSION } = s.h.load("src/types/session.ts");
  const { createSessionSnapshot, serializeSession } = s.h.load("src/utils/session.ts");
  const { validateSession } = s.h.load("src/utils/sessionImport.ts");
  const { RECOVERY_STORAGE_VERSION, validateRecoveryRecord } = s.h.load("src/utils/indexedDbRecovery.ts");
  importEvents(s, [2, 7, 11].map(id => ({ id, timestamp: id + 0.381, type: "goal", playerId })), 12);
  const original = s.session.events[0];
  assert(s.session.updateEvent(original, s.session.players[1].id, { type: "goal" })); s.update();
  assert(s.session.deleteEvent(7)); s.update();
  const snapshot = createSessionSnapshot({ ...s.session.getSessionData(),
    exportedAt: "2026-12-19T12:00:00Z", video: { fileName: "match.mp4", fileSize: 123, duration: 1000 } });
  const json = JSON.parse(serializeSession(snapshot)), imported = validateSession(json);
  assert(imported.valid);
  assert.equal(SESSION_SCHEMA_VERSION, 1); assert.equal(json.schemaVersion, 1);
  assert.equal(RECOVERY_STORAGE_VERSION, 1);
  assert.deepEqual(Array.from(imported.session.events, event => event.id), [2, 11]);
  assert.equal(imported.session.events[0].playerId, s.session.players[1].id);
  assert.equal(imported.session.events[0].timestamp, original.timestamp);
  assert.equal(imported.session.nextEventId, 12);
  assert.deepEqual(JSON.parse(JSON.stringify(imported.session)), json);
  const recovery = validateRecoveryRecord({ storageVersion: 1, savedAt: "2026-12-19T12:00:00Z", session: json });
  assert(recovery);
  assert.equal(recovery.storageVersion, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(recovery.session)), json);
});

test("Custom edits preserve optional-player semantics and shared trimmed description limits", () => {
  const s = setup();
  assert(s.session.saveEvent(1.381, undefined, { type: "custom", description: "Original" })); s.update();
  for (const description of ["", " \t\n ", "x".repeat(161)]) {
    const before = s.session.events;
    assert.equal(s.session.updateEvent(before[0], undefined, { type: "custom", description }), false); s.update();
    assert.equal(s.session.events, before);
    assert.equal(s.session.getSessionData().nextEventId, 2);
  }
  for (const [description, expected] of [["  Edited  ", "Edited"], ["x".repeat(160), "x".repeat(160)]]) {
    const original = s.session.events[0];
    assert(s.session.updateEvent(original, undefined, { type: "custom", description })); s.update();
    assert.equal(s.session.events[0].description, expected);
    assert.equal(Object.hasOwn(s.session.events[0], "playerId"), false);
    assert.equal(s.session.events[0].id, original.id);
    assert.equal(s.session.events[0].timestamp, original.timestamp);
    assert.equal(s.session.getSessionData().nextEventId, 2);
  }
});

test("deleting a player retains historical event references and Unknown player display", () => {
  const s = setup(), playerId = s.session.players[0].id;
  assert(s.session.saveEvent(10, playerId, { type: "goal" })); s.update();
  const event = s.session.events[0];
  assert(s.session.deletePlayer(playerId)); s.update();
  assert.equal(s.session.events[0], event);
  assert.equal(event.playerId, playerId);
  const { formatEventPlayer } = s.h.load("src/utils/players.ts");
  assert.equal(formatEventPlayer(event.playerId, s.session.players), "Unknown player");
});

test("validated imported session restores copied domain data and sparse allocators for snapshots", () => {
  const s = setup();
  const { createSessionSnapshot } = s.h.load("src/utils/session.ts");
  const { validateSession } = s.h.load("src/utils/sessionImport.ts");
  const input = createSessionSnapshot({
    players: [{ id: 2, name: "Existing" }],
    events: [{ id: 8, type: "goal", playerId: 4, timestamp: 15 }],
    nextPlayerId: 10, nextEventId: 20, match: { homeTeam: "Home" },
    createdAt: "2026-11-13T10:00:00Z", exportedAt: "2026-11-13T11:00:00Z",
    video: { fileName: "match.mp4", fileSize: 123, duration: 100 },
  });
  const validated = validateSession(input);
  assert(validated.valid);
  s.session.applyImportedSession(validated.session); s.update();
  const snapshot = createSessionSnapshot({ ...s.session.getSessionData(), video: input.video, exportedAt: input.exportedAt });
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), JSON.parse(JSON.stringify(input)));
  assert.notEqual(s.session.players[0], validated.session.players[0]);
  assert.notEqual(s.session.events[0], validated.session.events[0]);
  assert.notEqual(s.session.getSessionData().match, validated.session.match);
  assert(s.session.addPlayer("New", "")); s.update();
  assert.equal(s.session.players.at(-1).id, 10);
  assert(s.session.saveEvent(20, undefined, { type: "custom", description: "Continued" })); s.update();
  assert.equal(s.session.events.at(-1).id, 20);
  assert.equal(s.session.events[0].playerId, 4);
});

test("playback history clearing preserves metadata and allocators; normal reset keeps only the roster and player allocator", () => {
  const s = setup();
  s.session.resetAnalysisSession("original creation time"); s.update();
  assert(s.session.addPlayer("Added", "")); s.update();
  assert(s.session.saveEvent(10, undefined, { type: "custom", description: "Saved" })); s.update();
  const before = s.session.getSessionData();
  s.session.clearEvents(); s.update();
  const cleared = s.session.getSessionData();
  assert.equal(cleared.events.length, 0);
  assert.equal(cleared.nextEventId, before.nextEventId);
  assert.equal(cleared.nextPlayerId, before.nextPlayerId);
  assert.equal(cleared.createdAt, before.createdAt);
  assert.equal(cleared.match, before.match);
  s.session.resetAnalysisSession("new creation time"); s.update();
  const reset = s.session.getSessionData();
  assert.equal(reset.players, before.players);
  assert.equal(reset.nextPlayerId, before.nextPlayerId);
  assert.equal(reset.events.length, 0);
  assert.equal(reset.nextEventId, 1);
  assert.equal(reset.createdAt, "new creation time");
  assert.equal(JSON.stringify(reset.match), "{}");
});
