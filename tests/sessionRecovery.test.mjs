import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit } from "./helpers/exitAnalysis.mjs";

const plain = value => JSON.parse(JSON.stringify(value));
const tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function fixture() {
  return { storageVersion: 1, savedAt: "2026-12-01T10:30:00.000Z", session: {
    schemaVersion: 1, createdAt: "2026-11-29T10:00:00Z", exportedAt: "2026-11-29T11:00:00Z",
    match: { homeTeam: "Home" }, video: { fileName: "original.mp4", fileSize: 123, duration: 1000 },
    players: [{ id: 2, name: "Player" }], nextPlayerId: 8, nextEventId: 10,
    events: [{ id: 9, type: "goal", playerId: 7, timestamp: 50 }],
  } };
}
function memoryStore(initial = null) {
  let record = initial;
  const calls = [];
  return { calls, get record() { return record; },
    async load() { calls.push("load"); return record; },
    async save(value) { calls.push("save"); record = plain(value); },
    async clear() { calls.push("clear"); record = null; },
  };
}
function orchestration(store, initial = null) {
  const h = createHarness(), ctx = h.context();
  const hook = h.load("src/hooks/useSessionRecovery.ts").useSessionRecovery;
  let snapshot = initial, state, applied = [];
  function Component() {
    state = hook(snapshot, value => { applied.push(value); }, store);
    return null;
  }
  const update = () => h.render(Component, {}, ctx);
  update();
  return { h, ctx, update, applied, get state() { return state; },
    setSnapshot(value) { snapshot = value; state.commit(); update(); },
    finalize() { snapshot = applied.at(-1); state.commit(); update(); },
    async settle() { await tick(); update(); await tick(); update(); },
  };
}

test("recovery envelope validates its own version/time and delegates all domain validation", () => {
  const h = createHarness(), { validateRecoveryRecord: validate } = h.load("src/utils/indexedDbRecovery.ts");
  const record = fixture();
  assert.deepEqual(plain(validate(record)), record);
  for (const key of ["storageVersion", "savedAt", "session"]) {
    const invalid = { ...record }; delete invalid[key]; assert.equal(validate(invalid), null, key);
  }
  for (const value of [null, [], 1, "bad", {}, { ...record, storageVersion: 2 },
    ...[1, "", "bad", "2026-12-01", "2026-13-01T00:00:00Z"].map(savedAt => ({ ...record, savedAt }))]) {
    assert.equal(validate(value), null);
  }
  for (const patch of [{ schemaVersion: 2 }, { players: [{ id: 2, name: "" }] },
    { events: [{ ...record.session.events[0], type: "unknown" }] },
    { nextPlayerId: 7 }, { nextEventId: 9 }]) {
    assert.equal(validate({ ...record, session: { ...record.session, ...patch } }), null, JSON.stringify(patch));
  }
  assert.equal(validate(record).session.events[0].playerId, 7); // Historical orphan is valid.
  const normalized = validate({ ...record, blob: "ignored", session: { ...record.session, draft: "ignored" } });
  assert(!("blob" in normalized)); assert(!("draft" in normalized.session));
});

test("ordered storage loads null, overwrites one slot, clears and propagates operation failures", async () => {
  const h = createHarness(), { orderRecoveryStore } = h.load("src/utils/indexedDbRecovery.ts");
  const memory = memoryStore(), ordered = orderRecoveryStore(memory), a = fixture(), b = fixture();
  b.session.nextEventId = 11;
  assert.equal(await ordered.load(), null);
  await ordered.save(a); assert.deepEqual(await ordered.load(), a);
  await ordered.save(b); assert.deepEqual(await ordered.load(), b);
  await ordered.clear(); assert.equal(await ordered.load(), null);
  for (const name of ["load", "save", "clear"]) {
    const broken = orderRecoveryStore({ ...memory, [name]() { throw new Error(name); } });
    await assert.rejects(broken[name](a), new RegExp(name));
    if (name !== "load") assert.equal(await broken.load(), null); // No poisoned queue.
  }
});

test("slow save A cannot overtake B or resurrect data after an ordered clear", async () => {
  const h = createHarness(), { orderRecoveryStore } = h.load("src/utils/indexedDbRecovery.ts");
  const first = deferred(), calls = []; let record;
  const store = orderRecoveryStore({
    async load() { return record; },
    async save(value) { calls.push(value); if (value === "A") await first.promise; record = value; },
    async clear() { calls.push("clear"); record = null; },
  });
  const a = store.save("A"), b = store.save("B"), clear = store.clear(), c = store.save("C");
  await tick(); assert.deepEqual(calls, ["A"]);
  first.resolve(); await Promise.all([a, b, clear, c]);
  assert.deepEqual(calls, ["A", "B", "clear", "C"]); assert.equal(record, "C");
});

test("bootstrap protects writes; Recover stages only and final commit preserves IDs and metadata", async () => {
  const loading = deferred(), store = memoryStore(fixture()); store.load = () => loading.promise;
  const s = orchestration(store, fixture().session);
  assert.equal(s.state.bootstrap.state, "checking");
  s.update(); await tick(); assert.equal(store.calls.length, 0);
  loading.resolve(fixture()); await s.settle();
  assert.equal(s.state.bootstrap.state, "available"); assert.equal(store.calls.length, 0);
  s.state.recover(); s.update(); await s.settle();
  assert.deepEqual(plain(s.applied[0]), fixture().session); assert.equal(store.calls.length, 0);
  s.finalize(); await s.settle();
  assert.equal(store.record.session.nextPlayerId, 8); assert.equal(store.record.session.events[0].playerId, 7);
  assert.equal(s.state.autosave.state, "saved"); assert.equal(s.state.autosave.savedAt, store.record.savedAt);
  const count = store.calls.length; s.update(); await s.settle(); assert.equal(store.calls.length, count);
  s.h.dispose(s.ctx);
});

test("invalid recovery is preserved until discard finishes; empty landing is never saved", async () => {
  const invalid = { ...fixture(), storageVersion: 99 }, store = memoryStore(invalid), clearing = deferred();
  store.clear = () => { store.calls.push("clear"); return clearing.promise; };
  const s = orchestration(store);
  await s.settle(); assert.equal(s.state.bootstrap.state, "invalid");
  s.update(); await tick(); assert.deepEqual(store.record, invalid); assert.deepEqual(store.calls, ["load"]);
  const discard = s.state.discard(); s.update(); await tick();
  assert.equal(s.state.bootstrap.state, "discarding");
  clearing.resolve(); await discard; await s.settle();
  assert.equal(s.state.bootstrap.state, "resolved"); assert.deepEqual(store.calls, ["load", "clear"]);
  s.h.dispose(s.ctx);
  const empty = memoryStore(), fresh = orchestration(empty);
  await fresh.settle(); assert.equal(fresh.state.autosave.state, "ready"); assert.deepEqual(empty.calls, ["load"]);
  fresh.h.dispose(fresh.ctx);
});

for (const operation of ["load", "save", "clear"]) test(`${operation} failure releases the UI with unavailable autosave and no retry writes`, async () => {
  const store = memoryStore(operation === "clear" ? fixture() : null);
  store[operation] = async () => { throw new Error("storage"); };
  const s = orchestration(store);
  await s.settle();
  if (operation === "clear") { await s.state.discard(); await s.settle(); }
  if (operation === "save") { s.setSnapshot(fixture().session); await s.settle(); }
  assert.equal(s.state.autosave.state, "unavailable");
  s.setSnapshot({ ...fixture().session, nextEventId: 11 }); await s.settle();
  assert.equal(s.state.autosave.state, "unavailable");
  s.h.dispose(s.ctx);
});

test("latest queued revision alone reports Saved; effect replay and unmount ignore stale results", async () => {
  const store = memoryStore(), first = deferred(), writes = [];
  store.save = async record => { writes.push(record); if (writes.length === 1) await first.promise; };
  const s = orchestration(store); await s.settle();
  s.setSnapshot(fixture().session); await tick();
  s.setSnapshot({ ...fixture().session, nextEventId: 20 }); await tick();
  assert.equal(writes.length, 1); first.resolve(); await s.settle();
  assert.equal(writes.length, 2); assert.equal(writes[1].session.nextEventId, 20);
  assert.equal(s.state.autosave.savedAt, writes[1].savedAt);
  s.h.dispose(s.ctx);
  const load = deferred(), replayStore = memoryStore(fixture()); replayStore.load = () => load.promise;
  const r = orchestration(replayStore);
  // StrictMode replays setup after cleanup without discarding hook state.
  r.h.dispose(r.ctx); r.ctx.effects = []; r.update();
  load.resolve(fixture()); await r.settle();
  assert.equal(r.state.bootstrap.state, "available"); assert.deepEqual(replayStore.calls, []);
  r.h.dispose(r.ctx);
  const lateLoad = deferred(), late = orchestration({ ...memoryStore(), load: () => lateLoad.promise });
  late.h.dispose(late.ctx); lateLoad.resolve(fixture()); await tick(); late.update();
  assert.equal(late.state.bootstrap.state, "checking");
});

function workspace(store) {
  let failUrl = false, active = false, tree;
  const h = createHarness(undefined, { URL: { createObjectURL() { if (failUrl) throw Error("url"); return "blob:active"; }, revokeObjectURL() {} } });
  const ctx = h.context(true), names = ["VideoPlayer", "SessionImport", "VideoReattachment", "EventButtons", "EventForm", "EventsPanel",
    "PlayersPanel", "SessionPanel", "LandingRecoveryCard", "SessionRecoveryPrompt", "SavedEventSummary", "DeleteEventConfirmation", "ReviewControls"];
  const components = Object.fromEntries(names.map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  const update = () => tree = h.render(components.VideoPlayer, { isAnalysisActive: active, onAnalysisActiveChange: value => active = value,
    eventShortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS, recoveryStore: store }, ctx);
  const component = name => nodes(tree, n => n.type === components[name])[0];
  const file = { name: "match.mp4", size: 12, type: "video/mp4" };
  update();
  return { h, ctx, update, component, components, file,
    get tree() { return tree; }, failUrl(value) { failUrl = value; },
    select() { nodes(tree, n => n.type === "input" && n.props.accept?.includes("video/mp4"))[0].props.onChange({ currentTarget: { files: [file], value: "" } }); update(); },
    ready() { nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata(); update(); },
    async settle() { await tick(); update(); await tick(); update(); },
  };
}

test("workspace recovery uses the import/reattach path; accepted video updates metadata and historical IDs remain safe", async () => {
  const store = memoryStore(fixture()), s = workspace(store);
  assert.equal(s.component("SessionRecoveryPrompt"), undefined); assert(s.component("SessionImport"));
  await s.settle(); s.component("LandingRecoveryCard").props.recover(); s.update(); await s.settle();
  assert(s.component("VideoReattachment")); assert.equal(nodes(s.tree, n => n.type === "video").length, 0);
  assert.deepEqual(store.record.session.events, fixture().session.events);
  const selected = { fileName: "different.webm", fileSize: 99, duration: 900 };
  s.component("VideoReattachment").props.onAttach({ name: selected.fileName, type: "video/webm", size: 99 }, selected, true);
  s.update(); await s.settle(); assert.deepEqual(store.record.session.video, selected);
  s.h.media.duration = 900; s.ready(); await s.settle();
  s.component("EventButtons").props.onOpenPlayers(); s.update();
  s.component("PlayersPanel").props.onAdd("New", ""); s.update(); await s.settle();
  assert.equal(store.record.session.players.at(-1).id, 8); assert.equal(store.record.session.nextPlayerId, 9);
  s.h.dispose(s.ctx);
});

test("workspace saves committed event/roster CRUD but ignores drafts, filters, Review, seek and panels", async () => {
  const store = memoryStore(), s = workspace(store);
  await s.settle(); assert.deepEqual(store.calls, ["load"]);
  s.select(); s.ready(); await s.settle();
  assert.equal(store.record.session.video.fileName, "match.mp4");
  const count = store.calls.length;
  s.h.media.currentTime = 27; s.component("EventButtons").props.onSelect("custom"); s.update(); await s.settle();
  assert.equal(store.calls.length, count); assert.equal(store.record.session.events.length, 0);
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Committed" }); s.update(); await s.settle();
  assert.equal(store.record.session.events[0].timestamp, 27); assert.equal(store.record.session.nextEventId, 2);
  s.component("SavedEventSummary").props.onEdit(); s.update(); await s.settle();
  assert.equal(store.record.session.events[0].description, "Committed");
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Edited" }); s.update(); await s.settle();
  assert.equal(store.record.session.events[0].description, "Edited");
  const beforeUI = store.calls.length;
  s.component("EventButtons").props.onOpenEvents(); s.update();
  s.component("EventsPanel").props.onEventTypeChange("custom"); s.update();
  s.component("EventsPanel").props.onStartReview(); s.update();
  s.component("ReviewControls").props.onNext(); s.update();
  s.component("ReviewControls").props.onExit(); s.update(); s.h.press("2"); s.update();
  await s.settle(); assert.equal(store.calls.length, beforeUI);
  s.component("EventButtons").props.onOpenPlayers(); s.update();
  s.component("PlayersPanel").props.onAdd("Added", "5"); s.update(); await s.settle();
  const id = store.record.session.players.at(-1).id;
  s.component("PlayersPanel").props.onUpdate(id, "Renamed", "6"); s.update(); await s.settle();
  assert.equal(store.record.session.players.at(-1).name, "Renamed");
  s.component("PlayersPanel").props.onDelete(id); s.update(); await s.settle();
  assert(!store.record.session.players.some(player => player.id === id)); assert.equal(store.record.session.nextPlayerId, id + 1);
  s.component("PlayersPanel").props.onClose(); s.update();
  s.component("SavedEventSummary").props.onDelete(); s.update();
  s.component("DeleteEventConfirmation").props.onConfirm(); s.update(); await s.settle();
  assert.equal(store.record.session.events.length, 0); assert.equal(store.record.session.nextEventId, 2);
  assert.deepEqual(Object.keys(store.record.session).sort(), Object.keys(fixture().session).sort());
  const serialized = JSON.stringify(store.record);
  for (const excluded of ["blob:", "currentTime", "pending", "draft", "filters", "reviewIndex", "resumeTime", "overlay"]) assert(!serialized.includes(excluded));
  s.h.dispose(s.ctx);
});

test("invalid/cancelled staged imports and failed video preparation preserve recovery; accepted import replaces it", async () => {
  const store = memoryStore(), s = workspace(store); await s.settle(); s.select(); s.ready(); await s.settle();
  await confirmExit(s.h, s.update);
  const before = plain(store.record), count = store.calls.length;
  const imported = s.h.context(); let tree;
  const render = () => tree = s.h.render(s.components.SessionImport, s.component("SessionImport").props, imported);
  render(); await nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: [{ text: async () => "bad" }], value: "" } }); render();
  assert(text(tree).includes("This analysis could not be loaded."));
  s.component("SessionImport").props.onImport(fixture().session); s.update(); await s.settle();
  assert.deepEqual(store.record, before); assert.equal(store.calls.length, count);
  s.component("VideoReattachment").props.onCancel(); s.update(); s.failUrl(true); s.select(); await s.settle();
  assert.deepEqual(store.record, before); assert.equal(store.calls.length, count);
  s.failUrl(false); s.select(); s.ready(); await s.settle(); assert.equal(store.record.session.nextEventId, 1);
  await confirmExit(s.h, s.update); s.component("SessionImport").props.onImport(fixture().session); s.update(); await s.settle();
  const waiting = plain(store.record); assert.notDeepEqual(waiting.session.events, fixture().session.events);
  const video = fixture().session.video;
  assert(s.component("VideoReattachment").props.onAttach({ name: video.fileName, type: "video/mp4", size: video.fileSize }, video)); s.update(); await s.settle();
  assert.deepEqual(store.record.session.events, fixture().session.events); assert(!store.calls.includes("clear"));
  s.h.dispose(imported); s.h.dispose(s.ctx);
});
test("normal playback failure autosaves cleared history while retaining session metadata; storage failure leaves analysis usable", async () => {
  const store = memoryStore(), s = workspace(store); await s.settle(); s.select(); s.ready(); await s.settle();
  s.component("EventButtons").props.onSelect("custom"); s.update();
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Saved" }); s.update(); await s.settle();
  const video = store.record.session.video;
  nodes(s.tree, n => n.type === "video")[0].props.onError(); s.update(); await s.settle();
  assert.deepEqual(store.record.session.video, video); assert.equal(store.record.session.events.length, 0);
  s.h.dispose(s.ctx);
  const broken = memoryStore(); broken.load = async () => { throw Error("no storage"); };
  const b = workspace(broken); await b.settle(); b.select(); b.ready();
  b.component("EventButtons").props.onSelect("custom"); b.update();
  b.component("EventForm").props.onSave(undefined, { type: "custom", description: "Still works" }); b.update();
  b.component("EventButtons").props.onOpenSession(); b.update();
  const panel = b.h.render(b.components.SessionPanel, b.component("SessionPanel").props);
  assert(text(panel).includes("Autosave unavailable")); assert(text(panel).includes("Use Export session to create a manual backup."));
  let exported; b.h.load("src/utils/session.ts").downloadSession = value => exported = value;
  b.component("SessionPanel").props.onExportSession(); assert.equal(exported.events[0].description, "Still works");
  b.h.dispose(b.ctx);
});

test("recovery native dialog protects data on Escape and confirms discard with safe initial focus", () => {
  const h = createHarness(), ctx = h.context(), Prompt = h.load("src/components/SessionRecoveryPrompt.tsx").default;
  let recovered = 0, discarded = 0, focused = 0, tree;
  const modal = { open: false, showModal() { this.open = true; }, close() { this.open = false; } };
  ctx.refs[0] = { current: modal }; ctx.refs[1] = { current: { focus() { focused++; } } };
  const update = () => tree = h.render(Prompt, { bootstrap: { state: "available", record: fixture() }, recover() { recovered++; }, discard() { discarded++; } }, ctx);
  update(); assert(modal.open); assert.equal(focused, 1); assert.equal(tree.type, "dialog");
  assert(nodes(tree, n => n.props?.id === tree.props["aria-labelledby"])[0]);
  let prevented = false; tree.props.onCancel({ preventDefault() { prevented = true; }, stopPropagation() {} });
  assert(prevented); assert.equal(discarded, 0); assert.equal(recovered, 0);
  nodes(tree, n => n.type === "button" && text(n) === "Start fresh")[0].props.onClick(); update();
  assert(text(tree).includes("This cannot be undone")); assert.equal(discarded, 0);
  nodes(tree, n => n.type === "button" && text(n) === "Keep recovery")[0].props.onClick(); update();
  assert(text(tree).includes("Previous session found"));
  nodes(tree, n => n.type === "button" && text(n) === "Start fresh")[0].props.onClick(); update();
  nodes(tree, n => n.type === "button" && text(n) === "Discard and start fresh")[0].props.onClick(); assert.equal(discarded, 1);
  h.dispose(ctx); assert(!modal.open);
});
