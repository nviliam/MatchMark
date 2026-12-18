import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit } from "./helpers/exitAnalysis.mjs";

const plain = value => JSON.parse(JSON.stringify(value));
const tick = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const button = (tree, label) => nodes(tree, n => n.type === "button" && text(n) === label)[0];
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function fixture() {
  return { storageVersion: 1, savedAt: "2026-12-07T18:42:00.000Z", session: {
    schemaVersion: 1, createdAt: "2026-12-01T10:00:00Z", exportedAt: "2026-12-01T11:00:00Z",
    video: { fileName: "original.mp4", fileSize: 123, duration: 1000 }, match: { homeTeam: "Home" },
    players: [{ id: 2, name: "Retained player" }], nextPlayerId: 8, nextEventId: 10,
    events: [{ id: 9, type: "goal", playerId: 7, timestamp: 50 }],
  } };
}
function memory(initial = null) {
  let record = plain(initial);
  const calls = [];
  return { calls, get record() { return record; },
    async load() { calls.push("load"); return record; },
    async save(value) { calls.push("save"); record = plain(value); },
    async clear() { calls.push("clear"); record = null; },
  };
}
const file = { name: "original.mp4", type: "video/mp4", size: 123 };

function workspace(store = memory()) {
  let serial = 0, failAt = 0, active = false, tree, domain;
  const allocated = [], released = [], count = { apply: 0, reset: 0 };
  const h = createHarness(undefined, { URL: {
    createObjectURL() { if (++serial === failAt) throw Error("url"); const url = `blob:owned-${serial}`; allocated.push(url); return url; },
    revokeObjectURL(url) { released.push(url); },
  } });
  const domainModule = h.load("src/hooks/useMatchSession.ts"), original = domainModule.useMatchSession;
  domainModule.useMatchSession = () => {
    const state = original(); domain = plain(state.getSessionData());
    return { ...state,
      applyImportedSession(value) { count.apply++; state.applyImportedSession(value); },
      resetAnalysisSession(value) { count.reset++; state.resetAnalysisSession(value); },
    };
  };
  const names = ["VideoPlayer", "ExitAnalysisDialog", "LandingRecoveryCard", "SessionImport", "VideoReattachment", "EventButtons",
    "EventForm", "EventsPanel", "ReviewControls", "ShortcutsPanel", "PlayersPanel", "SessionPanel", "SavedEventSummary"];
  const components = Object.fromEntries(names.map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  const ctx = h.context(true), cardCtx = h.context();
  const update = () => tree = h.render(components.VideoPlayer, { isAnalysisActive: active,
    onAnalysisActiveChange: value => active = value, recoveryStore: store,
    eventShortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS }, ctx);
  const component = name => nodes(tree, n => n.type === components[name])[0];
  const card = () => component("LandingRecoveryCard") ? h.render(components.LandingRecoveryCard, component("LandingRecoveryCard").props, cardCtx) : null;
  update();
  return { h, ctx, store, count, allocated, released, update, component, card, cardCtx,
    get tree() { return tree; }, get domain() { return domain; }, get active() { return active; },
    async exit() { await confirmExit(h, update); },
    failNext(offset = 1) { failAt = serial + offset; },
    async settle() { await tick(); update(); await tick(); update(); },
    select(chosen = file) {
      nodes(tree, n => n.type === "input" && n.props.accept?.includes("video/mp4"))[0].props.onChange({ currentTarget: { files: chosen ? [chosen] : [], value: "" } }); update();
    },
    video() { return nodes(tree, n => n.type === "video")[0]; },
    ready(duration = 1000) { this.video().props.onLoadedMetadata({ currentTarget: { duration } }); update(); },
    recover() { component("LandingRecoveryCard").props.recover(); update(); },
    dispose() { h.dispose(cardCtx); h.dispose(ctx); },
  };
}
function probe(s) {
  const ctx = s.h.context(), listeners = new Map(); let tree, disposed = false;
  const feedback = { opened: 0, selectFocused: 0, anotherFocused: 0 };
  ctx.refs[0] = { current: { click() { feedback.opened++; }, addEventListener(name, fn) { listeners.set(name, fn); }, removeEventListener(name) { listeners.delete(name); } } };
  ctx.refs[3] = { current: { focus() { feedback.selectFocused++; } } };
  ctx.refs[5] = { current: { focus() { feedback.anotherFocused++; } } };
  function update() {
    const entry = s.component("VideoReattachment");
    if (!entry) { if (!disposed) s.h.dispose(ctx); disposed = true; tree = null; return; }
    tree = s.h.render(s.h.load("src/components/VideoReattachment.tsx").default, entry.props, ctx);
  }
  update();
  return { ctx, listeners, feedback, update, get tree() { return tree; },
    select(chosen = file) { nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: chosen ? [chosen] : [], value: "" } }); s.update(); update(); },
    ready(duration = 1000) { nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata({ currentTarget: { duration } }); s.update(); update(); },
    click(label) { button(tree, label).props.onClick(); s.update(); update(); },
    dispose() { if (!disposed) s.h.dispose(ctx); disposed = true; },
  };
}

// Render the real JSON boundary and model its normal unmount when landing changes.
function jsonPicker(s) {
  const ctx = s.h.context(), listeners = new Map(); let tree, disposed = false, opened = 0;
  ctx.refs[1] = { current: { click() { opened++; }, addEventListener(name, fn) { listeners.set(name, fn); }, removeEventListener(name) { listeners.delete(name); } } };
  function update() {
    const entry = s.component("SessionImport");
    if (!entry) { if (!disposed) s.h.dispose(ctx); disposed = true; tree = null; return; }
    tree = s.h.render(s.h.load("src/components/SessionImport.tsx").default, entry.props, ctx);
  }
  update();
  return { ctx, listeners, update, get tree() { return tree; }, get opened() { return opened; },
    read(value) {
      const pending = nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: {
        files: [{ text: typeof value === "function" ? value : async () => await value }], value: "analysis.json",
      } });
      update();
      return pending.then(() => { s.update(); update(); });
    },
    empty() { nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: [], value: "" } }); update(); },
    click(label) { button(tree, label).props.onClick(); s.update(); update(); },
    dispose() { if (!disposed) s.h.dispose(ctx); disposed = true; },
  };
}

function importedSession() {
  const value = fixture().session;
  value.createdAt = "2026-12-03T10:00:00Z";
  value.players[0].name = "Imported player";
  return value;
}

function exitDialog(s) {
  return s.h.render(s.h.load("src/components/ExitAnalysisDialog.tsx").default, s.component("ExitAnalysisDialog").props);
}
function openExit(s) { s.component("EventButtons").props.onExit(); s.update(); }
async function confirmLeaving(s, exportBackup = false, acceptRisk = false) {
  await s.component("ExitAnalysisDialog").props.onConfirm(exportBackup, acceptRisk); s.update();
}
async function workingAnalysis(s) {
  await s.settle(); s.select(); s.ready(); await s.settle();
  s.component("EventButtons").props.onSelect("custom"); s.update();
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Committed before Exit" }); s.update(); await s.settle();
}

for (const language of ["en", "hu"]) for (const action of ["cancel", "without", "export"]) test(`Exit ${action} has three localized choices and safe focus in ${language}`, async () => {
  const s = workspace(); await workingAnalysis(s); const t = s.h.load("src/i18n/translations.ts").createTranslator(language);
  s.h.provide(s.h.load("src/i18n/context.ts").TranslationContext, { language, t, setLanguage() {} }); s.update();
  const before = plain(s.domain), record = plain(s.store.record), writes = s.store.calls.length, exported = [];
  s.h.load("src/utils/session.ts").downloadSession = value => exported.push(plain(value));
  const video = s.video(); let returned = 0, landingFocused = 0;
  s.component("EventButtons").props.exitButtonRef.current = { focus() { returned++; } };
  nodes(s.tree, n => n.type === "section")[0].props.ref.current = { focus() { landingFocused++; } };
  openExit(s); assert(s.active); assert.equal(s.video().props.src, video.props.src);
  const ctx = s.h.context(), modal = { open: false, showModal() { this.open = true; }, close() { this.open = false; } }; let focused = 0;
  ctx.refs[0] = { current: modal }; ctx.refs[1] = { current: { focus() { focused++; } } };
  const tree = s.h.render(s.h.load("src/components/ExitAnalysisDialog.tsx").default, s.component("ExitAnalysisDialog").props, ctx);
  assert(modal.open); assert.equal(focused, 1); assert.equal(tree.props["aria-modal"], "true");
  assert.deepEqual(nodes(tree, n => n.type === "button").map(text), language === "en"
    ? ["Save and exit", "Exit without JSON backup", "Cancel"]
    : ["Mentés és kilépés", "Kilépés mentés nélkül", "Mégse"]);
  assert(!/export/i.test(text(tree)));
  if (language === "en") assert(text(tree).includes("Would you like to save a JSON backup of your analysis before leaving?"));
  assert.equal(button(tree, t("common.cancel")).props.autoFocus, true);
  assert(nodes(tree, n => n.props?.id === tree.props["aria-labelledby"])[0]);
  assert(nodes(tree, n => n.props?.id === tree.props["aria-describedby"])[0]);
  assert(text(tree).includes("JSON")); assert(!text(tree).includes(t("exit.unsaved"))); assert(!text(tree).includes(t("exit.draft")));
  if (action === "cancel") {
    tree.props.onCancel({ preventDefault() {}, stopPropagation() {} }); s.update();
    assert(s.active); assert.equal(s.video().props.src, video.props.src); assert.equal(returned, 1); assert.equal(landingFocused, 0);
  } else {
    await confirmLeaving(s, action === "export"); await s.settle();
    assert(!s.active); assert.equal(s.video(), undefined); assert.equal(s.component("ExitAnalysisDialog"), undefined);
    assert(s.component("SessionImport")); assert(button(s.card(), "Continue") || button(s.card(), "Folytatás"));
    assert(!text(s.tree).includes("Resume analysis")); assert(!text(s.tree).includes("Change video")); assert.equal(landingFocused, 1);
    assert.equal(s.released.filter(url => url === video.props.src).length, 1);
    video.props.onLoadedMetadata(); video.props.onError(); s.update(); assert(!s.active); assert.deepEqual(s.domain, before);
  }
  assert.equal(exported.length, action === "export" ? 1 : 0); assert.deepEqual(s.store.record, record); assert.equal(s.store.calls.length, writes);
  s.h.dispose(ctx); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("Exit Cancel preserves draft fields, filters and overlay; dialog blocks event keys, Quick Seek and Escape background handling", async () => {
  const s = workspace(); await workingAnalysis(s); s.component("EventButtons").props.onOpenEvents(); s.update();
  s.component("EventsPanel").props.onEventTypeChange("custom"); s.update(); const filter = s.component("EventsPanel").props.selectedEventType;
  const record = plain(s.store.record), writes = s.store.calls.length; openExit(s);
  s.h.press("f"); s.h.press("2", { code: "Digit2" }); s.h.press("Escape"); s.update();
  assert(s.component("ExitAnalysisDialog")); assert(s.component("EventsPanel")); assert.equal(s.component("EventForm"), undefined);
  s.component("ExitAnalysisDialog").props.onCancel(); s.update(); assert.equal(s.component("EventsPanel").props.selectedEventType, filter);
  s.component("EventsPanel").props.onClose(); s.update(); s.component("EventButtons").props.onSelect("custom"); s.update();
  const draft = s.component("EventForm").props.pending, ctx = s.h.context(); let form;
  const render = () => form = s.h.render(s.h.load("src/components/EventForm.tsx").default, s.component("EventForm").props, ctx);
  render(); nodes(form, n => n.type === "textarea")[0].props.onChange({ currentTarget: { value: "Unfinished text" } }); render();
  s.h.media.currentTime = 42; openExit(s); render(); assert(text(exitDialog(s)).includes("An unfinished event"));
  s.h.press("2", { code: "Digit2" }); s.h.press("Escape"); s.update(); assert.equal(s.h.media.currentTime, 42);
  s.component("ExitAnalysisDialog").props.onCancel(); s.update(); render();
  assert.equal(nodes(form, n => n.type === "textarea")[0].props.value, "Unfinished text"); assert.equal(s.component("EventForm").props.pending, draft);
  assert.deepEqual(s.store.record, record); assert.equal(s.store.calls.length, writes); s.h.dispose(ctx); s.dispose();
});

for (const exportBackup of [false, true]) test(`confirmed Exit discards unfinished edit without committing/exporting it (${exportBackup ? "JSON" : "no export"})`, async () => {
  const s = workspace(); await workingAnalysis(s); const record = plain(s.store.record), domain = plain(s.domain), exports = [];
  s.h.load("src/utils/session.ts").downloadSession = value => exports.push(plain(value));
  s.component("SavedEventSummary").props.onEdit(); s.update(); assert(s.component("EventForm").props.initialEvent);
  openExit(s); assert(text(exitDialog(s)).includes("unfinished event")); await confirmLeaving(s, exportBackup); await s.settle();
  assert.equal(s.component("EventForm"), undefined); assert.deepEqual(s.domain, domain); assert.deepEqual(s.store.record, record);
  if (exportBackup) assert.deepEqual(exports[0].events, domain.events); else assert.deepEqual(exports, []);
  s.dispose();
});

for (const next of ["retry", "cancel", "without"]) test(`export failure keeps video/domain/recovery/draft and allows ${next}`, async () => {
  const s = workspace(); await workingAnalysis(s); s.component("EventButtons").props.onSelect("custom"); s.update();
  const before = plain(s.domain), record = plain(s.store.record), video = s.video(), released = s.released.length;
  let downloads = 0; s.h.load("src/utils/session.ts").downloadSession = () => { downloads++; throw Error("raw download error"); };
  openExit(s); await confirmLeaving(s, true);
  assert(s.active); assert(s.component("EventForm")); assert.equal(s.video().props.src, video.props.src); assert.equal(s.released.length, released);
  assert(text(exitDialog(s)).includes("The JSON backup could not be saved. Please try again.")); assert(!text(exitDialog(s)).includes("raw download error"));
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, record);
  if (next === "cancel") { s.component("ExitAnalysisDialog").props.onCancel(); s.update(); assert(s.active); assert(s.component("EventForm")); }
  else { s.h.load("src/utils/session.ts").downloadSession = () => downloads++; await confirmLeaving(s, next === "retry"); assert(!s.active); }
  assert.equal(downloads, next === "retry" ? 2 : 1); s.dispose();
});

test("panel and Exit share canonical export; duplicate/stale confirm callbacks cannot download or exit twice", async () => {
  const s = workspace(); await workingAnalysis(s); const exported = [];
  s.h.load("src/utils/session.ts").downloadSession = value => exported.push(plain(value));
  s.component("EventButtons").props.onOpenSession(); s.update(); s.component("SessionPanel").props.onExportSession(); s.update();
  openExit(s); const confirm = s.component("ExitAnalysisDialog").props.onConfirm;
  const first = confirm(true), second = confirm(true); await Promise.all([first, second]); s.update(); await confirm(true); s.update();
  assert.equal(exported.length, 2); for (const value of exported) delete value.exportedAt; assert.deepEqual(exported[0], exported[1]);
  assert.equal(exported[0].schemaVersion, 1); assert(!s.active); assert.equal(s.video(), undefined); assert(!s.store.calls.includes("clear")); s.dispose();
});

test("Exit waits for all latest queued committed changes; teardown and late video callbacks cannot overwrite recovery", async () => {
  const s = workspace(); await workingAnalysis(s); const slow = deferred(), prior = plain(s.store.record), writes = [];
  s.store.save = async record => { writes.push(plain(record)); await slow.promise; s.store.last = plain(record); };
  s.component("EventButtons").props.onOpenPlayers(); s.update(); s.component("PlayersPanel").props.onAdd("Latest", "12"); s.update();
  s.component("PlayersPanel").props.onAdd("Latest too", "13"); s.update();
  const latest = plain(s.domain), video = s.video(); openExit(s); const leaving = confirmLeaving(s); await s.settle();
  assert(s.active); assert.equal(s.video().props.src, video.props.src); assert(s.component("ExitAnalysisDialog").props.busy);
  assert.deepEqual(s.store.record, prior); assert(text(exitDialog(s)).includes("Finishing local save"));
  slow.resolve(); await leaving; await s.settle(); assert(!s.active); assert.equal(writes.length, 2);
  assert.deepEqual(s.store.last.session.players, latest.players);
  assert.deepEqual(plain(s.component("LandingRecoveryCard").props.lastSaved), s.store.last);
  const count = writes.length; video.props.onLoadedMetadata(); video.props.onError(); s.update(); await s.settle();
  assert.equal(writes.length, count); assert.deepEqual(s.domain, latest); assert(!s.store.calls.includes("clear")); s.dispose();
});

test("Cancel while autosave is finishing prevents a late landing transition and retains the draft/video", async () => {
  const s = workspace(); await workingAnalysis(s); const slow = deferred(); s.store.save = async () => await slow.promise;
  s.component("EventButtons").props.onOpenPlayers(); s.update(); s.component("PlayersPanel").props.onAdd("Queued", ""); s.update();
  s.component("PlayersPanel").props.onClose(); s.update(); s.component("EventButtons").props.onSelect("custom"); s.update();
  const draft = s.component("EventForm").props.pending, url = s.video().props.src; openExit(s);
  const leaving = confirmLeaving(s); await s.settle(); s.component("ExitAnalysisDialog").props.onCancel(); s.update();
  slow.resolve(); await leaving; await s.settle(); assert(s.active); assert.equal(s.video().props.src, url);
  assert.equal(s.component("EventForm").props.pending, draft); assert.equal(s.component("ExitAnalysisDialog"), undefined); s.dispose();
});

for (const failure of ["missing-store", "write-error", "invalid-record"]) test(`unreliable autosave (${failure}) requires explicit risk acceptance, with working JSON fallback`, async () => {
  const store = failure === "missing-store" ? null : memory(failure === "invalid-record" ? { ...fixture(), storageVersion: 99 } : null);
  if (failure === "write-error") store.save = async () => { throw Error("storage"); };
  const s = workspace(store); await workingAnalysis(s); const before = plain(s.domain); let downloads = 0;
  s.h.load("src/utils/session.ts").downloadSession = () => downloads++;
  openExit(s); assert(text(exitDialog(s)).includes("not saved locally")); await confirmLeaving(s);
  assert(s.active); assert(s.component("ExitAnalysisDialog").props.needsRiskAcceptance); assert(button(exitDialog(s), "Exit anyway"));
  s.component("ExitAnalysisDialog").props.onCancel(); s.update(); assert(s.active); assert.deepEqual(s.domain, before);
  openExit(s); await confirmLeaving(s, true); assert(!s.active); assert.equal(downloads, 1); assert(!store?.calls.includes("clear"));
  s.select(); s.ready(); await s.settle(); openExit(s); await confirmLeaving(s); assert(s.active);
  await confirmLeaving(s, false, true); assert(!s.active); assert.equal(downloads, 1); s.dispose();
});

test("Exit preserves recovery; Continue restores only committed data via video selection, without playback/draft Resume", async () => {
  const s = workspace(); await workingAnalysis(s); const domain = plain(s.domain), record = plain(s.store.record);
  s.component("EventButtons").props.onSelect("custom"); s.update(); s.h.media.currentTime = 80;
  openExit(s); await confirmLeaving(s); assert(button(s.card(), "Continue")); assert.deepEqual(s.store.record, record);
  s.recover(); const p = probe(s); assert.equal(s.count.apply, 0); p.select(); p.ready(); await s.settle();
  assert(s.active); assert.equal(s.count.apply, 1); assert.deepEqual(s.domain.events, domain.events);
  assert.equal(s.component("EventForm"), undefined); assert.equal(s.h.media.currentTime, 0);
  await s.exit(); const calls = s.count.apply; assert.equal(s.component("VideoReattachment"), undefined);
  p.dispose(); s.dispose(); assert.equal(s.count.apply, calls); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("Exit Review only closes Review and keeps its analysis active", async () => {
  const s = workspace(); await workingAnalysis(s); s.component("EventButtons").props.onOpenEvents(); s.update();
  s.component("EventsPanel").props.onStartReview(); s.update(); const url = s.video().props.src;
  assert(s.component("ReviewControls")); assert.equal(s.component("ExitAnalysisDialog"), undefined);
  s.component("ReviewControls").props.onExit(); s.update(); assert(s.active); assert.equal(s.video().props.src, url);
  assert.equal(s.component("ReviewControls"), undefined); assert.equal(s.component("ExitAnalysisDialog"), undefined); s.dispose();
});

test("Exit dialog suspends shortcut reassignment capture and Cancel restores the waiting assignment", async () => {
  const s = workspace(); await workingAnalysis(s); s.component("EventButtons").props.onOpenShortcuts(); s.update();
  const Panel = s.h.load("src/components/ShortcutsPanel.tsx").default, ctx = s.h.context(); let tree, changed = 0;
  const render = () => tree = s.h.render(Panel, { ...s.component("ShortcutsPanel").props, onChange() { changed++; } }, ctx);
  render(); nodes(tree, n => n.type === "button" && n.props["aria-label"] === "Change Pass shortcut")[0].props.onClick(); render();
  openExit(s); render(); s.h.press("u"); s.h.press("Escape"); render();
  assert.equal(changed, 0); assert(s.component("ExitAnalysisDialog"));
  s.component("ExitAnalysisDialog").props.onCancel(); s.update(); render(); s.h.press("u"); render();
  assert.equal(changed, 1); s.h.dispose(ctx); s.dispose();
});

for (const language of ["en", "hu"]) test(`landing JSON → matching video → automatic single commit works in ${language} without confirmation, summary or Continue`, async () => {
  const s = workspace(memory(fixture())); await s.settle();
  const t = s.h.load("src/i18n/translations.ts").createTranslator(language);
  s.h.provide(s.h.load("src/i18n/context.ts").TranslationContext, { language, t, setLanguage() { assert.fail("load must not change language"); } }); s.update();
  const before = plain(s.domain), json = jsonPicker(s), imported = importedSession();
  json.click(t("session.import")); assert.equal(json.opened, 1);
  await json.read(JSON.stringify(imported)); await s.settle();
  assert.equal(json.tree, null); assert.equal(s.component("SessionImport"), undefined);
  assert.equal(nodes(s.tree, n => n.type === "dialog").length, 0);
  assert.equal(nodes(s.tree, n => n.props?.className === "session-imported").length, 0);
  assert(!text(s.tree).includes(imported.players[0].name)); assert(!text(s.tree).includes(imported.video.fileName));
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, fixture()); assert.deepEqual(s.store.calls, ["load"]);
  assert.equal(s.count.apply, 0); assert.equal(s.count.reset, 0);
  const p = probe(s); assert(button(p.tree, t("reattach.action"))); assert.equal(p.feedback.selectFocused, 1);
  p.select(); const ready = nodes(p.tree, n => n.type === "video")[0].props.onLoadedMetadata;
  p.ready(); ready({ currentTarget: { duration: 1000 } }); s.update(); await s.settle();
  assert(s.active); assert.equal(s.count.apply, 1); assert.equal(s.count.reset, 0); assert.equal(p.tree, null);
  assert.equal(s.component("VideoReattachment"), undefined); assert.equal(button(s.tree, "Continue analysis"), undefined);
  assert.equal(nodes(s.tree, n => n.type === "dl").length, 0);
  for (const key of ["events", "players", "createdAt", "nextPlayerId", "nextEventId", "match", "video"]) assert.deepEqual(s.store.record.session[key], imported[key], key);
  assert.equal(s.store.calls.filter(call => call === "save").length, 1); assert(!s.store.calls.includes("clear"));
  s.component("EventButtons").props.onOpenSession(); s.update();
  const panel = s.h.render(s.h.load("src/components/SessionPanel.tsx").default, s.component("SessionPanel").props);
  assert.equal(s.component("SessionPanel").props.onImportSession, undefined);
  assert.equal(nodes(panel, n => n.type === s.h.load("src/components/SessionImport.tsx").default).length, 0);
  assert(button(panel, t("session.export"))); assert(text(panel).includes(t("nav.session")));
  const serialized = JSON.stringify(s.store.record);
  for (const key of ["language", "token", "source", "candidate"]) assert(!serialized.includes(`"${key}"`));
  assert.equal(s.store.record.storageVersion, 1); assert.equal(s.store.record.session.schemaVersion, 1);
  p.dispose(); json.dispose(); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

const invalidImports = [
  ["parse", () => "{" , "json"],
  ["schema", value => { value.schemaVersion = 99; }, "version"],
  ["players", value => { value.players.push({ ...value.players[0] }); }, "players"],
  ["events", value => { value.events[0].type = "not-an-event"; }, "events"],
  ["allocator", value => { value.nextPlayerId = 2; }, "allocator"],
  ["historical reference", value => { value.events[0].playerId = -1; }, "events"],
  ["file read", () => { throw Error("sensitive raw read exception"); }, "read"],
];
for (const [kind, mutate, code] of invalidImports) test(`invalid ${kind} import shows a short retryable error without domain, recovery or autosave changes`, async () => {
  const s = workspace(); await s.settle(); await seedRuntime(s);
  const before = plain(s.domain), record = plain(s.store.record), writes = s.store.calls.length;
  const json = jsonPicker(s), value = importedSession();
  const input = kind === "file read" ? mutate : kind === "parse" ? mutate() : (mutate(value), JSON.stringify(value));
  await json.read(input); await s.settle();
  assert.equal(json.ctx.states[0], code); assert.equal(text(nodes(json.tree, n => n.props?.role === "alert")[0]), "This analysis could not be loaded. Choose another file.");
  assert(!text(json.tree).includes("sensitive")); assert(button(json.tree, "Choose another file")); assert(button(json.tree, "Cancel"));
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, record); assert.equal(s.store.calls.length, writes);
  assert.equal(s.count.apply, 0); assert.equal(s.video(), undefined); assert.equal(s.component("VideoReattachment"), undefined);
  await json.read(JSON.stringify(importedSession())); assert(s.component("VideoReattachment"));
  s.component("VideoReattachment").props.onCancel(); s.update(); json.dispose(); s.dispose();
});

test("JSON native picker cancellation, read cancellation and explicit candidate cancellation preserve committed runtime and full landing", async () => {
  const s = workspace(); await s.settle(); await seedRuntime(s);
  const before = plain(s.domain), record = plain(s.store.record), writes = s.store.calls.length;
  const json = jsonPicker(s); json.click("Load analysis"); json.click("Load analysis"); assert.equal(json.opened, 1);
  json.listeners.get("cancel")(); json.empty(); json.click("Load analysis"); assert.equal(json.opened, 2);
  const reading = deferred(), late = json.read(reading.promise); json.click("Cancel");
  reading.resolve(JSON.stringify(importedSession())); await late; assert.equal(s.component("VideoReattachment"), undefined);
  await json.read(JSON.stringify(importedSession())); const p = probe(s);
  p.click("Select video"); p.click("Select video"); assert.equal(p.feedback.opened, 1);
  p.listeners.get("cancel")(); p.select(null); p.click("Select video"); assert.equal(p.feedback.opened, 2);
  assert(s.component("VideoReattachment")); assert.equal(s.count.apply, 0);
  p.select(); const stale = nodes(p.tree, n => n.type === "video")[0]; p.click("Cancel");
  stale.props.onLoadedMetadata({ currentTarget: { duration: 1000 } }); stale.props.onError(); await s.settle();
  assert(s.component("SessionImport")); assert.equal(s.component("VideoReattachment"), undefined);
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, record); assert.equal(s.store.calls.length, writes);
  assert.equal(s.video(), undefined); assert(s.component("SessionImport"));
  assert(!s.active); assert.equal(button(s.tree, "Resume analysis"), undefined); assert.equal(s.count.apply, 0);
  p.dispose(); json.dispose(); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("late JSON A cannot replace validated JSON B, including after the JSON picker unmounts", async () => {
  const s = workspace(memory(fixture())); await s.settle(); const json = jsonPicker(s), slow = deferred();
  const readingA = json.read(slow.promise), b = importedSession(); b.players[0].name = "B wins";
  await json.read(JSON.stringify(b)); slow.resolve(JSON.stringify(fixture().session)); await readingA;
  assert.equal(s.component("VideoReattachment").props.expected.fileName, b.video.fileName); assert.equal(s.count.apply, 0);
  const p = probe(s); p.select(); p.ready(); await s.settle();
  assert.equal(s.domain.players[0].name, "B wins"); assert.equal(s.count.apply, 1);
  p.dispose(); json.dispose(); s.dispose();
});

test("starting New analysis invalidates a pending JSON read without changing new-analysis preparation", async () => {
  const s = workspace(memory(fixture())); await s.settle(); const json = jsonPicker(s), slow = deferred();
  const reading = json.read(slow.promise); s.select({ ...file, name: "new.mp4" }); json.update();
  assert.equal(s.component("SessionImport"), undefined); const preparing = s.video();
  slow.resolve(JSON.stringify(importedSession())); await reading;
  assert.equal(s.video().key, preparing.key); assert.equal(s.component("VideoReattachment"), undefined);
  assert.equal(s.count.apply, 0); assert.deepEqual(s.store.record, fixture());
  s.ready(100); await s.settle(); assert(s.active); assert.equal(s.count.reset, 1); assert.equal(s.count.apply, 0);
  assert.equal(s.store.record.session.video.fileName, "new.mp4"); json.dispose(); s.dispose();
});

test("import mismatch keeps candidate and old recovery; Choose another cleans the probe and Use anyway commits once", async () => {
  const s = workspace(memory(fixture())); await s.settle(); const before = plain(s.domain), json = jsonPicker(s);
  await json.read(JSON.stringify(importedSession())); const p = probe(s);
  p.select({ ...file, name: "wrong.mp4", size: 1 }); p.ready(25);
  const warning = nodes(p.tree, n => n.props?.className?.includes("video-match-warning"))[0];
  assert.deepEqual(nodes(warning, n => n.type === "button").map(text), ["Choose another video", "Use this video anyway"]);
  assert.equal(nodes(warning, n => n.type === "dl").length, 0); assert.equal(p.feedback.anotherFocused, 1);
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.calls, ["load"]); assert.deepEqual(s.store.record, fixture());
  const firstUrl = nodes(p.tree, n => n.type === "video")[0].props.src;
  p.click("Choose another video"); assert(s.released.includes(firstUrl)); assert(s.component("VideoReattachment"));
  assert.equal(s.count.apply, 0); assert.deepEqual(s.store.record, fixture());
  p.listeners.get("cancel")(); p.select({ ...file, name: "accepted.webm", type: "video/webm", size: 2 }); p.ready(900);
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.calls, ["load"]);
  const accept = button(p.tree, "Use this video anyway").props.onClick;
  accept(); accept(); s.update(); p.update(); await s.settle();
  assert(s.active); assert.equal(s.count.apply, 1); assert.equal(s.count.reset, 0);
  assert.equal(s.store.record.session.video.fileName, "accepted.webm"); assert.equal(s.store.record.session.video.duration, 900);
  assert.equal(s.store.calls.filter(call => call === "save").length, 1); assert(!s.store.calls.includes("clear"));
  p.dispose(); json.dispose(); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("stale video A metadata/error cannot commit over current video B in an imported candidate", async () => {
  const s = workspace(memory(fixture())); await s.settle(); const json = jsonPicker(s);
  await json.read(JSON.stringify(importedSession())); const p = probe(s);
  p.select({ ...file, name: "A.mp4" }); const stale = nodes(p.tree, n => n.type === "video")[0]; p.select();
  stale.props.onLoadedMetadata({ currentTarget: { duration: 1000 } }); stale.props.onError(); p.update();
  assert.equal(s.count.apply, 0); assert.deepEqual(s.store.calls, ["load"]); assert(s.released.includes(stale.props.src));
  p.ready(); await s.settle(); assert(s.active); assert.equal(s.count.apply, 1);
  assert.equal(s.store.record.session.video.fileName, file.name); p.dispose(); json.dispose(); s.dispose();
});

for (const fault of ["invalid-file", "probe-url", "metadata", "NaN", "Infinity", "negative-duration", "active-url"]) test(`import ${fault} failure is atomic and retryable`, async () => {
  const s = workspace(memory(fixture())); await s.settle(); const before = plain(s.domain), json = jsonPicker(s);
  await json.read(JSON.stringify(importedSession())); const p = probe(s);
  if (fault === "probe-url") s.failNext();
  p.select(fault === "invalid-file" ? { name: "bad.txt", type: "text/plain", size: 1 } : file);
  if (fault === "metadata") { nodes(p.tree, n => n.type === "video")[0].props.onError(); p.update(); }
  if (["NaN", "Infinity", "negative-duration"].includes(fault)) p.ready(fault === "NaN" ? NaN : fault === "Infinity" ? Infinity : -1);
  if (fault === "active-url") { s.failNext(); p.ready(); }
  await s.settle(); assert.equal(s.count.apply, 0); assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, fixture());
  assert.deepEqual(s.store.calls, ["load"]); assert(button(p.tree, "Select video"));
  p.select(); p.ready(); await s.settle(); assert(s.active); assert.equal(s.count.apply, 1);
  assert.equal(s.store.record.session.players[0].name, "Imported player");
  p.dispose(); json.dispose(); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("import final commit authorizes autosave, but old recovery remains until its ordered write completes", async () => {
  const saving = deferred(), store = memory(fixture()); let record = fixture();
  store.save = async value => { store.calls.push("save"); await saving.promise; record = plain(value); };
  const s = workspace(store); await s.settle(); const json = jsonPicker(s);
  await json.read(JSON.stringify(importedSession())); assert.deepEqual(store.calls, ["load"]);
  const p = probe(s); p.select(); p.ready(); await s.settle(); assert(s.active); assert.equal(s.count.apply, 1);
  assert.deepEqual(record, fixture()); assert.deepEqual(store.calls, ["load", "save"]);
  const leaving = s.exit(); await s.settle(); assert(s.active);
  assert.deepEqual(record, fixture()); assert(s.component("ExitAnalysisDialog").props.busy);
  saving.resolve(); await leaving; await s.settle(); assert.equal(record.session.players[0].name, "Imported player");
  assert.deepEqual(plain(s.component("LandingRecoveryCard").props.lastSaved), record);
  assert(!store.calls.includes("clear")); p.dispose(); json.dispose(); s.dispose();
});

test("unknown expected video metadata alone does not force a decision before automatic import commit", async () => {
  const s = workspace(memory(fixture())); await s.settle(); const json = jsonPicker(s), value = importedSession();
  value.video = { fileName: "", fileSize: null, duration: null };
  await json.read(JSON.stringify(value)); const p = probe(s); p.select(); p.ready(); await s.settle();
  assert(s.active); assert.equal(s.count.apply, 1); assert.equal(s.store.record.session.video.fileName, file.name);
  p.dispose(); json.dispose(); s.dispose();
});

for (const state of ["missing", "valid", "checking", "invalid", "unavailable", "load-error"]) test(`landing stays usable with ${state} recovery and never renders a startup modal`, async () => {
  const loading = deferred();
  const store = state === "unavailable" ? null : memory(state === "valid" ? fixture() : state === "invalid" ? { storageVersion: 99 } : null);
  if (state === "checking") store.load = () => loading.promise;
  if (state === "load-error") store.load = async () => { throw Error("storage"); };
  const s = workspace(store); await s.settle();
  assert(s.component("SessionImport"));
  assert(nodes(s.tree, n => n.type === "input" && n.props.accept?.includes("video/mp4"))[0]);
  assert.equal(nodes(s.tree, n => n.type === "dialog").length, 0);
  const card = s.card(); assert.equal(nodes(card, n => n.type === "dialog").length, 0);
  assert.equal(!!button(card, "Continue"), state === "valid");
  if (state === "valid") {
    assert(text(card).includes("Latest autosaved analysis")); assert(text(card).includes("original.mp4")); assert(button(card, "Discard"));
    for (const technical of ["schemaVersion", "fileSize", "duration", "nextPlayerId", "IndexedDB"]) assert(!text(card).includes(technical));
  }
  if (state === "invalid") { assert(button(card, "Discard local recovery")); assert(text(card).includes("Autosave is paused")); }
  if (state === "unavailable" || state === "load-error") assert.equal(s.component("LandingRecoveryCard").props.autosave.state, "unavailable");
  assert(!store?.calls.includes("save")); s.dispose();
});

test("Continue stages recovery without applying domain data; empty picker Cancel returns to the intact card", async () => {
  const s = workspace(memory(fixture())); await s.settle(); const before = s.domain;
  let returned = 0;
  s.component("LandingRecoveryCard").props.continueRef.current = { focus() { returned++; } };
  s.recover(); const p = probe(s);
  assert.deepEqual(s.domain, before); assert.equal(s.count.apply, 0); assert.deepEqual(s.store.calls, ["load"]);
  p.select(null); assert(s.component("VideoReattachment")); assert(button(p.tree, "Select video"));
  p.click("Cancel"); await s.settle();
  assert.equal(s.component("VideoReattachment"), undefined); assert(button(s.card(), "Continue"));
  assert.deepEqual(s.store.record, fixture()); assert.deepEqual(s.domain, before); assert.equal(s.count.apply, 0);
  assert.equal(returned, 1);
  p.dispose(); s.dispose();
});

test("native picker cancel keeps the validated candidate retryable; explicit Cancel removes it", async () => {
  const s = workspace(memory(fixture())); await s.settle(); s.recover(); const p = probe(s);
  assert(p.listeners.has("cancel")); p.listeners.get("cancel")(); s.update(); p.update();
  assert(s.component("VideoReattachment")); assert(button(p.tree, "Select video")); p.click("Cancel");
  assert.equal(p.listeners.size, 0); assert.equal(s.count.apply, 0); assert.deepEqual(s.store.record, fixture());
  assert(button(s.card(), "Continue")); s.dispose();
});

for (const fault of ["invalid-file", "probe-url", "metadata", "active-url"]) test(`recovery ${fault} failure preserves domain, recovery and temporary URL ownership`, async () => {
  const s = workspace(memory(fixture())); await s.settle(); const before = s.domain;
  s.recover(); const p = probe(s);
  if (fault === "probe-url") s.failNext();
  p.select(fault === "invalid-file" ? { name: "bad.txt", type: "text/plain", size: 1 } : file);
  if (fault === "metadata") { nodes(p.tree, n => n.type === "video")[0].props.onError(); p.update(); }
  if (fault === "active-url") { s.failNext(); p.ready(); }
  assert.equal(s.count.apply, 0); assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, fixture());
  assert.deepEqual(s.store.calls, ["load"]);
  p.click("Cancel"); await s.settle(); assert(button(s.card(), "Continue"));
  p.dispose(); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("recovery mismatch requires Use anyway; Choose another never commits and accepted recovery applies once", async () => {
  const s = workspace(memory(fixture())); await s.settle(); s.recover(); const p = probe(s);
  p.select({ ...file, name: "wrong.mp4" }); p.ready(50);
  assert(button(p.tree, "Use this video anyway")); assert.equal(s.count.apply, 0); assert.deepEqual(s.store.calls, ["load"]);
  p.click("Choose another video"); assert.equal(s.count.apply, 0);
  p.select({ ...file, name: "accepted.webm", type: "video/webm" }); p.ready(900);
  const accepted = button(p.tree, "Use this video anyway").props.onClick;
  accepted(); s.update(); p.update(); accepted(); s.update(); await s.settle();
  assert.equal(s.count.apply, 1); assert(s.active); assert.equal(s.count.reset, 0);
  assert.equal(s.store.record.session.video.fileName, "accepted.webm");
  for (const key of ["events", "players", "createdAt", "nextPlayerId", "nextEventId", "match"]) assert.deepEqual(s.store.record.session[key], fixture().session[key]);
  assert(!s.store.calls.includes("clear"));
  s.component("EventButtons").props.onOpenPlayers(); s.update(); s.component("PlayersPanel").props.onAdd("New", ""); s.update(); await s.settle();
  assert.equal(s.store.record.session.players.at(-1).id, 8);
  p.dispose(); s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("matching recovery finalizes automatically once, without an intermediate persisted candidate", async () => {
  const saving = deferred(), store = memory(fixture()); let saved;
  store.save = async value => { store.calls.push("save"); await saving.promise; saved = plain(value); };
  const s = workspace(store); await s.settle(); s.recover(); const p = probe(s); p.select();
  const metadata = nodes(p.tree, n => n.type === "video")[0].props.onLoadedMetadata;
  assert.equal(s.count.apply, 0); assert.deepEqual(store.calls, ["load"]);
  p.ready(); metadata({ currentTarget: { duration: 1000 } }); s.update(); await s.settle();
  assert.equal(s.count.apply, 1); assert(s.active); assert.equal(s.component("VideoReattachment"), undefined);
  const leaving = s.exit(); await s.settle(); assert(s.active);
  assert(s.component("ExitAnalysisDialog").props.busy); assert.equal(saved, undefined);
  saving.resolve(); await leaving; await s.settle(); assert.deepEqual(plain(s.component("LandingRecoveryCard").props.lastSaved), saved);
  assert(!button(s.card(), "Continue").props.disabled);
  const json = JSON.stringify(saved);
  for (const excluded of ["token", "source", "candidate", "blob:", "language"]) assert(!json.includes(`"${excluded}"`) && !json.includes("blob:"));
  assert.equal(saved.storageVersion, 1); assert.equal(saved.session.schemaVersion, 1);
  p.dispose(); s.dispose();
});

async function seedRuntime(s) {
  s.select(); s.ready(); await s.settle();
  s.component("EventButtons").props.onOpenPlayers(); s.update(); s.component("PlayersPanel").props.onAdd("Added", "5"); s.update();
  s.component("PlayersPanel").props.onClose(); s.update();
  s.component("EventButtons").props.onSelect("custom"); s.update();
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Committed data" }); s.update(); await s.settle();
  await s.exit();
}

for (const fault of ["picker-cancel", "invalid-file", "probe-url", "metadata-error", "NaN", "Infinity", "negative-duration", "active-url"]) test(`new analysis ${fault} preserves existing events, roster, allocators and persisted recovery`, async () => {
  const s = workspace(); await s.settle(); await seedRuntime(s);
  const before = plain(s.domain), record = plain(s.store.record), writes = s.store.calls.length, resets = s.count.reset;
  if (fault === "probe-url") s.failNext();
  s.select(fault === "picker-cancel" ? null : fault === "invalid-file" ? { name: "bad.txt", type: "text/plain", size: 1 } : { ...file, name: "new.mp4" });
  if (fault === "metadata-error") { s.video().props.onError(); s.update(); }
  if (["NaN", "Infinity", "negative-duration"].includes(fault)) s.ready(fault === "NaN" ? NaN : fault === "Infinity" ? Infinity : -1);
  if (fault === "active-url") { s.failNext(); s.ready(); }
  await s.settle(); assert.equal(s.count.reset, resets); assert.deepEqual(s.domain, before);
  assert.deepEqual(s.store.record, record); assert.equal(s.store.calls.length, writes);
  if (button(s.tree, "Cancel video selection")) { button(s.tree, "Cancel video selection").props.onClick(); s.update(); }
  assert(s.component("SessionImport")); assert.equal(s.video(), undefined); s.dispose();
  assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("new analysis commits only after metadata, preserves roster policy and ignores repeated/stale readiness", async () => {
  const s = workspace(); await s.settle(); await seedRuntime(s);
  const before = plain(s.domain), record = plain(s.store.record), resets = s.count.reset;
  s.select({ ...file, name: "superseded.mp4" }); const stale = s.video();
  s.select({ ...file, name: "final.mp4" }); const current = s.video();
  stale.props.onLoadedMetadata({ currentTarget: { duration: 5 } }); stale.props.onError(); s.update();
  assert.deepEqual(s.domain, before); assert.deepEqual(s.store.record, record);
  s.ready(100); current.props.onLoadedMetadata({ currentTarget: { duration: 100 } }); s.update(); await s.settle();
  assert.equal(s.count.reset, resets + 1); assert(s.active);
  assert.deepEqual(s.domain.events, []); assert.deepEqual(s.domain.players, before.players);
  assert.equal(s.domain.nextPlayerId, before.nextPlayerId); assert.equal(s.domain.nextEventId, 1);
  assert.equal(s.store.record.session.video.fileName, "final.mp4"); assert(!s.store.calls.includes("clear"));
  s.dispose(); assert.deepEqual([...s.released].sort(), [...s.allocated].sort());
});

test("a zero-event new analysis replaces old recovery only when its queued write actually commits", async () => {
  const saving = deferred(); let record = fixture(), clears = 0;
  const store = { async load() { return record; }, async save(next) { await saving.promise; record = plain(next); }, async clear() { clears++; record = null; } };
  const s = workspace(store); await s.settle(); const before = plain(s.domain);
  s.select({ ...file, name: "new-analysis.mp4" }); await s.settle();
  assert.deepEqual(s.domain, before); assert.deepEqual(record, fixture()); assert.equal(s.count.reset, 0);
  s.ready(42); await s.settle(); assert(s.active); assert.equal(s.count.reset, 1);
  assert.deepEqual(record, fixture()); assert.equal(clears, 0);
  const leaving = s.exit(); await s.settle(); assert(s.active);
  assert.equal(record.session.video.fileName, "original.mp4"); assert(s.component("ExitAnalysisDialog").props.busy);
  saving.resolve(); await leaving; await s.settle();
  assert.equal(record.session.video.fileName, "new-analysis.mp4"); assert.deepEqual(record.session.events, []);
  assert.equal(s.component("LandingRecoveryCard").props.lastSaved.session.video.fileName, "new-analysis.mp4");
  assert.equal(clears, 0); s.dispose();
});

test("discard queued behind an in-flight write does not resurrect recovery or mutate runtime", async () => {
  const saving = deferred(); let record = fixture();
  const store = { async load() { return record; }, async save(next) { await saving.promise; record = plain(next); }, async clear() { record = null; } };
  const s = workspace(store); await s.settle(); s.select(); s.ready(); await s.settle();
  const before = plain(s.domain), leaving = s.exit(); await s.settle();
  saving.resolve(); await leaving; await s.settle();
  const discarding = s.component("LandingRecoveryCard").props.discard(); s.update();
  await discarding; await s.settle();
  assert.equal(record, null); assert.equal(s.card(), null); assert.deepEqual(s.domain, before);
  await s.settle(); assert.equal(record, null); s.dispose();
});

for (const finishBeforeLoad of [false, true]) test(`late bootstrap leaves the user's ${finishBeforeLoad ? "committed" : "staged"} new analysis alone`, async () => {
  const loading = deferred(), store = memory(fixture()); store.load = () => loading.promise;
  const s = workspace(store); s.select({ ...file, name: "chosen.mp4" }); const candidate = s.video();
  if (finishBeforeLoad) s.ready(100);
  await s.settle(); assert(!store.calls.includes("save")); assert.equal(s.count.apply, 0);
  loading.resolve(fixture()); await s.settle();
  assert.equal(s.count.apply, 0); assert.equal(nodes(s.tree, n => n.type === "dialog").length, 0);
  if (!finishBeforeLoad) { assert.equal(s.video().key, candidate.key); assert.deepEqual(store.record, fixture()); s.ready(100); await s.settle(); }
  assert.equal(s.count.reset, 1); assert(s.active); assert.equal(store.record.session.video.fileName, "chosen.mp4"); s.dispose();
});

test("invalid recovery never overwrites silently, including after a successful new analysis", async () => {
  const invalid = { ...fixture(), storageVersion: 99 }, store = memory(invalid), s = workspace(store);
  await s.settle(); s.select(); s.ready(); await s.settle();
  assert(s.active); assert.deepEqual(store.record, invalid); assert.deepEqual(store.calls, ["load"]);
  s.component("EventButtons").props.onOpenSession(); s.update();
  const Panel = s.h.load("src/components/SessionPanel.tsx").default;
  assert(text(s.h.render(Panel, s.component("SessionPanel").props)).includes("Autosave is paused")); s.dispose();
});

test("invalid recovery can be explicitly discarded without changing a usable runtime", async () => {
  const store = memory({ ...fixture(), storageVersion: 99 }), s = workspace(store);
  await s.settle(); s.select(); s.ready(); await s.settle();
  await s.exit(); const before = plain(s.domain);
  button(s.card(), "Discard local recovery").props.onClick();
  const dialog = nodes(s.card(), n => n.type === "dialog")[0];
  await button(dialog, "Discard").props.onClick(); await s.settle();
  assert.equal(store.record, null); assert.equal(s.card(), null); assert.deepEqual(s.domain, before);
  assert.deepEqual(store.calls, ["load", "clear"]); s.dispose();
});

test("explicit discard preserves runtime and cannot resurrect the unchanged snapshot; later committed edits autosave", async () => {
  const s = workspace(); await s.settle(); await seedRuntime(s); const before = plain(s.domain);
  const record = plain(s.store.record), card = s.card(); button(card, "Discard").props.onClick();
  let dialog = s.card(); assert.equal(nodes(dialog, n => n.type === "dialog").length, 1);
  button(dialog, "Keep").props.onClick(); assert.deepEqual(s.store.record, record);
  button(s.card(), "Discard").props.onClick(); dialog = s.card();
  const modal = nodes(dialog, n => n.type === "dialog")[0];
  modal.props.onCancel({ preventDefault() {}, stopPropagation() {} }); assert.deepEqual(s.store.record, record);
  button(s.card(), "Discard").props.onClick(); dialog = s.card();
  await button(nodes(dialog, n => n.type === "dialog")[0], "Discard").props.onClick(); await s.settle();
  assert.equal(s.store.record, null); assert.equal(s.card(), null); assert.deepEqual(s.domain, before);
  for (let i = 0; i < 3; i++) { s.update(); await s.settle(); }
  assert.equal(s.store.record, null); assert.equal(s.store.calls.at(-1), "clear");
  s.select(); s.ready(); await s.settle();
  s.component("EventButtons").props.onSelect("custom"); s.update();
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "After discard" }); s.update(); await s.settle();
  assert.equal(s.store.record.session.events.at(-1).description, "After discard"); s.dispose();
});

test("lifecycle commit is single-use, retryable after preparation failure, and stale tokens die on cancel/unmount", () => {
  const h = createHarness(), ctx = h.context(), hook = h.load("src/hooks/useAnalysisLifecycle.ts").useAnalysisLifecycle;
  let state, applied = 0;
  function Component() { state = hook(); return null; }
  const update = () => h.render(Component, {}, ctx); update();
  const first = state.stage({ source: "recovery", session: fixture().session }); update();
  assert.equal(state.commit(first.token, () => false), false);
  assert(state.commit(first.token, () => { applied++; return true; }));
  assert.equal(state.commit(first.token, () => { applied++; return true; }), false); assert.equal(applied, 1);
  const second = state.stage({ source: "new" }); update(); state.cancel();
  assert.equal(state.commit(second.token, () => { applied++; return true; }), false);
  const third = state.stage({ source: "import", session: fixture().session }); update(); h.dispose(ctx);
  ctx.effects = []; update(); assert.equal(state.commit(third.token, () => { applied++; return true; }), false);
  assert.equal(applied, 1); h.dispose(ctx);
});

for (const language of ["en", "hu"]) test(`landing recovery and discard confirmation are localized and accessible in ${language}`, async () => {
  const h = createHarness(), ctx = h.context(), Card = h.load("src/components/LandingRecoveryCard.tsx").default;
  const t = h.load("src/i18n/translations.ts").createTranslator(language);
  h.provide(h.load("src/i18n/context.ts").TranslationContext, { language, t, setLanguage() {} });
  let focused = 0, returned = 0, cleared = 0, landingFocused = 0;
  const modal = { open: false, showModal() { this.open = true; }, close() { this.open = false; } };
  ctx.refs[0] = { current: modal }; ctx.refs[1] = { current: { focus() { focused++; } } };
  ctx.refs[2] = { current: { focus() { returned++; } } };
  const props = { bootstrap: { state: "available", record: fixture() }, lastSaved: fixture(), autosave: { state: "paused" }, recover() {}, discard() { cleared++; }, onDiscarded() { landingFocused++; } };
  const render = () => h.render(Card, props, ctx);
  let tree = render(); assert(button(tree, t("recovery.continue"))); assert(text(tree).includes(t("recovery.latest")));
  const metadata = nodes(tree, n => n.props?.className === "landing-recovery-metadata")[0];
  const savedTime = nodes(metadata, n => n.type === "time")[0];
  const local = new Date(props.lastSaved.savedAt);
  const pad = value => String(value).padStart(2, "0");
  assert.equal(text(savedTime), `${local.getFullYear()}.${pad(local.getMonth() + 1)}.${pad(local.getDate())}. ${pad(local.getHours())}:${pad(local.getMinutes())}`);
  assert.equal(savedTime.props.dateTime, props.lastSaved.savedAt);
  assert(text(metadata).includes(" · original.mp4"));
  assert(!text(metadata).includes(language === "hu" ? "Mentve:" : "Saved "));
  assert.equal(nodes(tree, n => n.type === "h2")[0].props.id, "landing-recovery-title");
  assert.equal(text(nodes(tree, n => n.type === "h2")[0]), language === "hu" ? "Legutóbbi automatikus mentés" : "Latest autosaved analysis");
  button(tree, t("recovery.discardAction")).props.onClick(); tree = render();
  assert(modal.open); assert.equal(focused, 1);
  const dialog = nodes(tree, n => n.type === "dialog")[0];
  assert(nodes(dialog, n => n.props?.id === dialog.props["aria-labelledby"])[0]);
  assert(nodes(dialog, n => n.props?.id === dialog.props["aria-describedby"])[0]);
  assert.equal(button(dialog, t("recovery.keepAction")).props.autoFocus, true);
  dialog.props.onCancel({ preventDefault() {}, stopPropagation() {} }); render();
  assert.equal(cleared, 0); assert.equal(returned, 1); assert.equal(modal.open, false);
  button(render(), t("recovery.discardAction")).props.onClick(); tree = render();
  await button(nodes(tree, n => n.type === "dialog")[0], t("recovery.discardAction")).props.onClick();
  props.lastSaved = null; props.bootstrap = { state: "resolved" }; assert.equal(render(), null);
  assert.equal(cleared, 1); assert.equal(landingFocused, 1); h.dispose(ctx);
});
