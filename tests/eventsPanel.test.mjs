import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit, cancelExit as cancelAnalysisExit } from "./helpers/exitAnalysis.mjs";

test("panel options, labels and action placement follow metadata, including an added definition", async () => {
  const h = createHarness((source, filename) => filename.endsWith("eventDefinitions.ts")
    ? source.replace('  pass: {', '  experimental: { id: "experimental", labelKey: "events.experimental", category: "possession", order: 5, rail: "left", playerRequired: true, fields: [] },\n  pass: {')
    : filename.endsWith("en.ts") ? source.replace('"events.shot": "Shot"', '"events.shot": "Attempt"').replace('"events.pass": "Pass"', '"events.experimental": "New event", "events.pass": "Pass"') : source);
  const Panel = h.load("src/components/EventsPanel.tsx").default;
  const Buttons = h.load("src/components/EventButtons.tsx").default;
  const { ORDERED_EVENT_TYPES, getEventLabel } = h.load("src/config/eventDefinitions.ts");
  const { DEFAULT_EVENT_SHORTCUTS } = h.load("src/config/eventShortcuts.ts");
  let changed;
  const panel = h.render(Panel, { events: [], totalEventCount: 0, selectedEventType: "all", selectedPlayerId: "all", players: [], onEventTypeChange: value => changed = value });
  const options = nodes(nodes(panel, n => n.type === "select")[0], n => n.type === "option");
  assert.deepEqual(options.map(n => n.props.value), ["all", ...ORDERED_EVENT_TYPES]);
  for (const option of options.slice(1)) assert.equal(text(option), getEventLabel(option.props.value));
  assert.equal(options[1].props.value, "experimental");
  const select = nodes(panel, n => n.type === "select")[0];
  select.props.onChange({ currentTarget: { value: "experimental" } });
  assert.equal(changed, "experimental");
  select.props.onChange({ currentTarget: { value: "invalid" } });
  assert.equal(changed, "experimental");
  const buttons = h.render(Buttons, { shortcuts: { ...DEFAULT_EVENT_SHORTCUTS, experimental: "j" } });
  const left = nodes(buttons, n => n.props?.["aria-label"] === "left actions")[0];
  assert(text(left).includes("New event"));
  assert(text(buttons).includes("Attempt"));
});

test("filter state survives panel lifecycle, seek uses exact timestamps, and workflow guards remain intact", async () => {
  const h = createHarness(), ctx = h.context(true);
  const Player = h.load("src/components/VideoPlayer.tsx").default;
  const Panel = h.load("src/components/EventsPanel.tsx").default;
  const List = h.load("src/components/EventList.tsx").default;
  const Buttons = h.load("src/components/EventButtons.tsx").default;
  const Form = h.load("src/components/EventForm.tsx").default;
  const Summary = h.load("src/components/SavedEventSummary.tsx").default;
  const Delete = h.load("src/components/DeleteEventConfirmation.tsx").default;
  const Settings = h.load("src/components/ShortcutsPanel.tsx").default;
  const { DEFAULT_EVENT_SHORTCUTS } = h.load("src/config/eventShortcuts.ts");
  let active = false, tree;
  const shortcuts = { ...DEFAULT_EVENT_SHORTCUTS, shot: "h" };
  const update = () => tree = h.render(Player, { isAnalysisActive: active, onAnalysisActiveChange: value => active = value, eventShortcuts: shortcuts }, ctx);
  const component = Type => nodes(tree, n => n.type === Type)[0];
  const open = () => { component(Buttons).props.onOpenEvents(); update(); };
  const panel = () => h.render(Panel, component(Panel).props);
  const filter = value => { nodes(panel(), n => n.type === "select")[0].props.onChange({ currentTarget: { value } }); update(); };
  const playerFilter = value => { nodes(panel(), n => n.type === "select")[1].props.onChange({ currentTarget: { value } }); update(); };
  const press = (key, extra) => { h.press(key, extra); update(); };
  const upload = () => { nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: [{ name: "video.mp4", type: "video/mp4" }], value: "video.mp4" } }); update(); };
  const ready = () => { nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata(); update(); };
  const close = () => { nodes(panel(), n => n.props?.["aria-label"] === "Close events")[0].props.onClick(); update(); };
  const count = expected => {
    assert.equal(component(Panel).props.events.length, expected);
    assert.equal(text(nodes(panel(), n => n.props?.role === "status")[0]), `\u00b7 ${expected}`);
  };
  update(); upload(); ready(); open();
  assert.equal(component(Panel).props.selectedEventType, "all");
  assert.equal(text(h.render(List, nodes(panel(), n => n.type === List)[0].props)), "No events yet.");
  count(0); close();
  for (const [type, timestamp, playerId] of [["shot", 80.25, 1], ["pass", 15.5, 3], ["shot", 12.75, 2], ["interception", 10, 1], ["pass", 22, 3], ["shot", 45.125, 1], ["tackle", 38, 2], ["ball-recovery", 5, 3]]) {
    h.media.currentTime = timestamp;
    component(Buttons).props.onSelect(type); update();
    const details = { type, ...(type === "shot" ? { outcome: "on-target", bodyPart: "foot" } : {}), ...(type === "pass" ? { subtype: "regular", outcome: "completed" } : {}), ...(type === "tackle" ? { outcome: "won" } : {}) };
    component(Form).props.onSave(playerId, details); update();
  }
  open(); count(8);
  for (const [type, expected] of [["shot", 3], ["pass", 2], ["all", 8], ["aerial-duel", 0]]) {
    filter(type); count(expected);
    assert.equal(nodes(panel(), n => n.type === "select")[0].props.value, type);
  }
  assert(text(panel()).includes("No events match these filters."));
  for (const [type, player, expected] of [["all", "all", 8], ["shot", "all", 3], ["shot", "1", 2], ["all", "1", 3], ["all", "all", 8], ["pass", "3", 2], ["aerial-duel", "1", 0]]) {
    const position = h.media.currentTime;
    filter(type); playerFilter(player); count(expected);
    assert.equal(h.media.currentTime, position);
    for (const event of component(Panel).props.events) {
      assert(type === "all" || event.type === type);
      assert(player === "all" || event.playerId === Number(player));
    }
    assert.equal(component(Panel).props.selectedPlayerId, player === "all" ? "all" : Number(player));
    assert.equal(nodes(panel(), n => n.type === "select")[1].props.value, player === "all" ? "all" : Number(player));
  }
  assert(text(panel()).includes("No events match these filters."));
  filter("shot"); playerFilter("all"); close(); open(); assert.equal(component(Panel).props.selectedEventType, "shot"); count(3);
  press("Escape"); open(); assert.equal(component(Panel).props.selectedEventType, "shot");
  const filtered = component(Panel).props.events;
  assert.deepEqual(Array.from(filtered, event => event.timestamp), [12.75, 45.125, 80.25]);
  const rows = h.render(List, nodes(panel(), n => n.type === List)[0].props);
  h.media.paused = true;
  nodes(rows, n => n.props?.className === "event-list-seek")[1].props.onClick(); update();
  assert.equal(h.media.currentTime, 45.125); assert(h.media.paused); assert(!component(Panel));
  open(); count(3); assert.equal(component(Panel).props.totalEventCount, 8);
  press("h"); assert(!component(Form));
  const before = h.media.currentTime; press("3", { code: "Digit3" }); assert.equal(h.media.currentTime, before + 1.5);
  playerFilter("1"); count(2);
  assert.deepEqual(Array.from(component(Panel).props.events, event => event.timestamp), [45.125, 80.25]);
  const combinedRows = h.render(List, nodes(panel(), n => n.type === List)[0].props);
  nodes(combinedRows, n => n.type === "button")[0].props.onClick(); update();
  assert.equal(h.media.currentTime, 45.125); assert(h.media.paused); assert(!component(Panel));
  open(); count(2);
  component(Buttons).props.onOpenShortcuts(); update(); assert(component(Settings)); assert(!component(Panel));
  const settingsUI = h.render(Settings, component(Settings).props);
  nodes(settingsUI, n => n.props?.["aria-label"] === "Close keyboard shortcuts")[0].props.onClick(); update();
  assert(!component(Settings));
  component(Buttons).props.onOpenShortcuts(); update();
  open(); assert.equal(component(Panel).props.selectedEventType, "shot");
  component(Buttons).props.onExit(); update();
  cancelAnalysisExit(h, update);
  assert(component(Panel)); open(); count(2); assert.equal(component(Panel).props.selectedPlayerId, 1);
  close(); open(); count(2); assert.equal(component(Panel).props.selectedPlayerId, 1); close();
  press("h"); assert.equal(component(Form).props.pending.type, "shot");
  assert(component(Buttons).props.eventsDisabled); open(); assert(!component(Panel)); press("Escape");
  // Saving another event while a filter is retained updates the derived results.
  h.media.currentTime = 100; press("h"); component(Form).props.onSave(1, { type: "shot", outcome: "goal", bodyPart: "head" }); update();
  component(Summary).props.onEdit(); update(); open(); assert(!component(Panel)); press("Escape");
  component(Summary).props.onDelete(); update(); open(); assert(!component(Panel));
  component(Delete).props.onConfirm(); update(); open(); count(2); playerFilter("all"); count(3); filter("all"); count(8);
  filter("shot"); playerFilter("3"); await confirmExit(h, update); upload(); ready(); open();
  assert.equal(component(Panel).props.selectedEventType, "all"); assert.equal(component(Panel).props.selectedPlayerId, "all"); count(0);
  filter("shot"); playerFilter("2"); nodes(tree, n => n.type === "video")[0].props.onError(); update();
  upload(); ready(); open(); assert.equal(component(Panel).props.selectedEventType, "all"); assert.equal(component(Panel).props.selectedPlayerId, "all");
  h.dispose(ctx); assert.equal(h.listeners.size, 0);
});

test("player options and selection workflow use the central roster with 18 players and duplicate labels", async () => {
  const roster = Array.from({ length: 18 }, (_, i) => ({ id: i + 100, name: i < 2 ? "Same Player" : "Player " + i, ...(i === 2 ? {} : { number: i < 2 ? 9 : i }) }));
  const h = createHarness();
  const Panel = h.load("src/components/EventsPanel.tsx").default;
  const Form = h.load("src/components/EventForm.tsx").default;
  const players = roster;
  const snapshot = JSON.stringify(players);
  players.forEach(Object.freeze); Object.freeze(players);
  let selected;
  const props = { events: [], totalEventCount: 0, selectedEventType: "all", selectedPlayerId: 100, players, onPlayerChange: value => selected = value };
  const panel = h.render(Panel, props);
  const select = nodes(panel, n => n.type === "select")[1];
  const options = nodes(select, n => n.type === "option");
  assert.deepEqual(options.map(n => n.props.value), ["all", ...roster.map(player => player.id)]);
  assert.equal(text(options[0]), "All players");
  assert.equal(text(options[1]), "#9 Same Player");
  assert.equal(text(options[2]), "#9 Same Player");
  assert.equal(text(options[3]), "Player 2");
  assert.equal(select.props.value, 100);
  select.props.onChange({ currentTarget: { value: "101" } }); assert.equal(selected, 101);
  for (const value of ["Unknown Player", "99999", "", "0101"]) {
    select.props.onChange({ currentTarget: { value } }); assert.equal(selected, 101);
  }
  select.props.onChange({ currentTarget: { value: "all" } }); assert.equal(selected, "all");
  const form = h.render(Form, { players, pending: { type: "interception", timestamp: 10 }, disabled: false });
  const step = nodes(form, n => n.props?.["aria-label"] === "Player")[0];
  const choices = nodes(step, n => n.type === "button");
  assert.equal(choices.length, 18);
  assert.deepEqual(choices.map(text), options.slice(1).map(text));
  assert.equal(JSON.stringify(players), snapshot);
});

test("unknown players render safely in both the event list and saved summary", async () => {
  const h = createHarness();
  const List = h.load("src/components/EventList.tsx").default;
  const Summary = h.load("src/components/SavedEventSummary.tsx").default;
  const event = Object.freeze({ id: 1, type: "shot", playerId: 99999, timestamp: 12.375, outcome: "on-target", bodyPart: "foot" });
  const list = h.render(List, { players: [], events: Object.freeze([event]), disabled: false });
  const summary = h.render(Summary, { players: [], event, disabled: false });
  assert(text(list).includes("Unknown player"));
  assert(text(summary).includes("Unknown player"));
  assert.equal(event.playerId, 99999);
});

const sparseEvents = [
  { id: 2, timestamp: 50.381, type: "shot", playerId: 1, outcome: "goal", bodyPart: "head" },
  { id: 7, timestamp: 10.381, type: "pass", playerId: 2, subtype: "regular", outcome: "completed" },
  { id: 11, timestamp: 20.381, type: "shot", playerId: 1, outcome: "on-target", bodyPart: "foot" },
];

function deleteWorkspace(store = null) {
  const h = createHarness(), ctx = h.context(true);
  const names = ["VideoPlayer", "EventButtons", "EventsPanel", "EventList", "EventForm", "SavedEventSummary",
    "DeleteEventConfirmation", "ReviewControls", "ExitAnalysisDialog", "PlayersPanel"];
  const components = Object.fromEntries(names.map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  const domainModule = h.load("src/hooks/useMatchSession.ts"), useDomain = domainModule.useMatchSession;
  let domain, tree, active = false;
  domainModule.useMatchSession = () => { domain = useDomain(); return domain; };
  const update = () => tree = h.render(components.VideoPlayer, { isAnalysisActive: active,
    onAnalysisActiveChange: value => active = value,
    eventShortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS, recoveryStore: store }, ctx);
  const component = name => nodes(tree, n => n.type === components[name])[0];
  const panel = () => component("EventsPanel").props;
  const panelUI = () => h.render(components.EventsPanel, panel());
  const listUI = () => h.render(components.EventList, nodes(panelUI(), n => n.type === components.EventList)[0].props);
  const open = () => { component("EventButtons").props.onOpenEvents(); update(); };
  const request = id => { panel().onRequestDelete(id); update(); };
  const confirm = () => { panel().onConfirmDelete(); update(); };
  const cancel = () => { panel().onCancelDelete(); update(); };
  const seed = (events = sparseEvents, nextEventId = 12, players = domain.players) => {
    const snapshot = h.load("src/utils/session.ts").createSessionSnapshot({ ...domain.getSessionData(),
      events, nextEventId, players,
      nextPlayerId: Math.max(domain.getSessionData().nextPlayerId, ...events.map(event => (event.playerId ?? 0) + 1), ...players.map(player => player.id + 1)),
      exportedAt: "2026-12-19T12:00:00Z",
      video: { fileName: "match.mp4", fileSize: 123, duration: 1000 } });
    const result = h.load("src/utils/sessionImport.ts").validateSession(snapshot);
    assert(result.valid); domain.applyImportedSession(result.session); update();
  };
  const save = (timestamp, description) => {
    h.media.currentTime = timestamp; component("EventButtons").props.onSelect("custom"); update();
    component("EventForm").props.onSave(undefined, { type: "custom", description }); update();
  };
  const settle = async () => { for (let i = 0; i < 3; i++) { for (let j = 0; j < 20; j++) await Promise.resolve(); update(); } };
  update();
  nodes(tree, n => n.type === "input" && n.props.accept?.includes("video/mp4"))[0].props.onChange({ currentTarget: {
    files: [{ name: "match.mp4", size: 123, type: "video/mp4" }], value: "" } }); update();
  nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata(); update();
  return { h, ctx, components, component, update, panel, panelUI, listUI, open, request, confirm, cancel, seed, save, settle,
    get domain() { return domain; }, get tree() { return tree; }, dispose: () => h.dispose(ctx) };
}

test("each sparse event row has separate native seek, Edit and Delete controls without nested interactive elements", () => {
  const h = createHarness(), List = h.load("src/components/EventList.tsx").default;
  const sought = [], requested = [], edited = [];
  const props = { events: sparseEvents, players: [], disabled: false,
    onSeek: time => sought.push(time), onRequestDelete: id => requested.push(id), onRequestEdit: id => edited.push(id) };
  const tree = h.render(List, props), rows = nodes(tree, n => n.type === "li");
  assert.equal(rows.length, 3);
  for (const [index, row] of rows.entries()) {
    assert.equal(row.props.onClick, undefined);
    const [seek, actions] = row.props.children;
    assert.equal(seek.props.className, "event-list-seek");
    assert.equal(actions.props.className, "event-list-actions");
    const buttons = nodes(row, n => n.type === "button");
    assert.equal(buttons.length, 3);
    for (const button of buttons) {
      assert.equal(button.props.type, "button");
      assert.equal(nodes(button.props.children, n => ["button", "a", "input", "select"].includes(n.type)).length, 0);
    }
    const edit = buttons[1], remove = buttons[2];
    assert.equal(text(edit), "Edit"); assert.equal(edit.props.disabled, false);
    edit.props.onClick(); assert.equal(edited.at(-1), sparseEvents[index].id);
    assert.equal(sought.length, index);
    assert.equal(text(remove), "Delete");
    assert.equal(remove.props.disabled, false);
    remove.props.onClick();
    assert.equal(requested.at(-1), sparseEvents[index].id);
    assert.equal(sought.length, index);
    seek.props.onClick(); assert.equal(sought.at(-1), sparseEvents[index].timestamp);
  }
  const disabled = h.render(List, { ...props, disabled: true });
  for (const button of nodes(disabled, n => n.type === "button")) {
    assert.equal(button.props.disabled, true); button.props.onClick();
  }
  assert.equal(requested.length, 3); assert.equal(edited.length, 3); assert.equal(sought.length, 3);
});

test("Events Delete opens reused inline confirmation; Cancel and Escape preserve domain state and panel", () => {
  const s = deleteWorkspace(); s.seed(); s.open();
  const before = s.domain.events, nextId = s.domain.getSessionData().nextEventId, time = s.h.media.currentTime;
  const remove = nodes(s.listUI(), n => n.props?.className === "event-delete-button")[1];
  remove.props.onClick(); s.update();
  assert.equal(s.panel().deletingEventId, 11); assert.equal(s.h.media.currentTime, time);
  const confirmation = nodes(s.panelUI(), n => n.type === s.components.DeleteEventConfirmation)[0];
  assert(confirmation.props.inPanel); assert.equal(confirmation.props.event.id, 11);
  const ui = s.h.render(s.components.DeleteEventConfirmation, confirmation.props);
  assert.equal(ui.props.role, "group"); assert(text(ui).includes("Delete this event?"));
  assert.deepEqual(nodes(ui, n => n.type === "button").map(text), ["Cancel", "Delete"]);
  assert.equal(s.component("DeleteEventConfirmation"), undefined); // No second bottom-rail confirmation.
  s.cancel(); assert.equal(s.domain.events, before); assert.equal(s.panel().deletingEventId, null);
  s.request(7);
  for (const extra of [{ repeat: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }]) {
    s.h.press("Escape", extra); s.update(); assert.equal(s.panel().deletingEventId, 7);
  }
  s.h.press("Escape"); s.update();
  assert(s.component("EventsPanel")); assert.equal(s.panel().deletingEventId, null);
  assert.equal(s.domain.events, before); assert.equal(s.domain.getSessionData().nextEventId, nextId);
  s.h.press("Escape"); s.update(); assert.equal(s.component("EventsPanel"), undefined); s.dispose();
});

test("filtered sparse deletion preserves filters, remaining object identities and allocator, including empty results", () => {
  const s = deleteWorkspace(); s.seed(); s.open();
  s.panel().onEventTypeChange("shot"); s.panel().onPlayerChange(1); s.update();
  assert.deepEqual(Array.from(s.panel().events, event => event.id), [11, 2]);
  const before = s.domain.events, nextId = s.domain.getSessionData().nextEventId;
  s.request(11); s.confirm();
  assert.deepEqual(Array.from(s.domain.events, event => event.id), [2, 7]);
  assert.equal(s.domain.events[0], before[0]); assert.equal(s.domain.events[1], before[1]);
  assert.equal(s.domain.getSessionData().nextEventId, nextId);
  assert.equal(s.panel().selectedEventType, "shot"); assert.equal(s.panel().selectedPlayerId, 1);
  assert.deepEqual(Array.from(s.panel().events, event => event.id), [2]);
  assert.equal(text(nodes(s.panelUI(), n => n.props?.role === "status")[0]), "· 1");
  s.request(2); s.confirm();
  assert.equal(s.panel().selectedEventType, "shot"); assert.equal(s.panel().selectedPlayerId, 1);
  assert.equal(s.panel().events.length, 0); assert.equal(s.panel().totalEventCount, 1);
  assert(text(s.panelUI()).includes("No events match these filters."));
  assert.equal(s.domain.getSessionData().nextEventId, 12);
  s.panel().onClose(); s.update(); s.save(60, "After deletion");
  assert.equal(s.domain.events.at(-1).id, 12); s.dispose();
});

test("pending confirmation guards seek, filters, Review, overlay changes and duplicate or stale actions", () => {
  const s = deleteWorkspace(); s.seed();
  s.component("EventButtons").props.onOpenPlayers(); s.update();
  const stalePlayers = s.component("PlayersPanel").props, roster = s.domain.players;
  s.open();
  const before = s.domain.events, ready = s.panel(), buttons = s.component("EventButtons").props;
  const time = s.h.media.currentTime;
  ready.onRequestDelete(7); ready.onRequestDelete(2); s.update();
  assert.equal(s.panel().deletingEventId, 7);
  ready.onSeek(500); ready.onEventTypeChange("shot"); ready.onPlayerChange(2); ready.onStartReview(); ready.onClose();
  for (const key of ["onOpenPlayers", "onOpenShortcuts", "onOpenSession", "onOpenEvents"]) buttons[key]();
  stalePlayers.onClose();
  assert.equal(stalePlayers.onAdd("Must not add", ""), false);
  assert.equal(stalePlayers.onUpdate(1, "Must not edit", ""), false);
  assert.equal(stalePlayers.onDelete(1), false);
  buttons.onSelect("shot"); s.update();
  assert.equal(s.h.media.currentTime, time); assert.equal(s.panel().selectedEventType, "all");
  assert.equal(s.panel().selectedPlayerId, "all"); assert.equal(s.domain.events, before);
  assert.equal(s.domain.players, roster);
  assert.equal(s.component("EventForm"), undefined); assert.equal(s.component("ReviewControls"), undefined);
  const panel = s.panelUI();
  assert(nodes(panel, n => n.type === "select").every(n => n.props.disabled));
  assert(nodes(panel, n => n.type === "button").every(n => n.props.disabled));
  assert(nodes(s.listUI(), n => n.type === "button").every(n => n.props.disabled));
  const staleConfirm = s.panel().onConfirmDelete, staleCancel = s.panel().onCancelDelete;
  staleConfirm(); staleConfirm(); s.update();
  assert.deepEqual(Array.from(s.domain.events, event => event.id), [2, 11]);
  s.request(2); staleConfirm(); staleCancel(); s.update();
  assert.equal(s.panel().deletingEventId, 2); assert.equal(s.domain.events.length, 2);
  s.cancel(); s.dispose();
});

test("retained Events delete callbacks reject create/edit drafts, Review, other panels and Exit", () => {
  const s = deleteWorkspace(); s.save(1, "Saved"); s.open();
  const retained = s.panel(), before = s.domain.events;
  s.panel().onClose(); s.update(); s.component("EventButtons").props.onSelect("custom"); s.update();
  retained.onRequestDelete(1); s.update();
  assert(s.component("EventForm")); assert.equal(s.domain.events, before);
  s.h.press("Escape"); s.update();
  s.component("EventButtons").props.onSelect("custom"); s.update();
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Saved again" }); s.update();
  s.component("SavedEventSummary").props.onEdit(); s.update();
  retained.onRequestDelete(1); s.update(); assert(s.component("EventForm"));
  assert.equal(s.domain.events.length, 2); s.h.press("Escape"); s.update();
  s.open(); s.panel().onStartReview(); s.update(); retained.onRequestDelete(1); s.update();
  assert(s.component("ReviewControls")); assert.equal(s.component("EventsPanel"), undefined);
  const review = s.h.render(s.components.ReviewControls, s.component("ReviewControls").props);
  assert(!nodes(review, n => n.type === "button").some(n => text(n) === "Delete"));
  s.h.press("Escape"); s.update();
  s.component("EventButtons").props.onOpenPlayers(); s.update(); retained.onRequestDelete(1); s.update();
  assert(s.component("PlayersPanel")); assert.equal(s.component("EventsPanel"), undefined);
  s.open(); s.request(1); const confirm = s.panel().onConfirmDelete;
  s.component("EventButtons").props.onExit(); s.update(); confirm(); retained.onRequestDelete(2); s.update();
  assert(s.component("ExitAnalysisDialog")); assert.equal(s.domain.events.length, 2);
  cancelAnalysisExit(s.h, s.update); assert.equal(s.panel().deletingEventId, 1);
  s.cancel(); s.dispose();
});

test("Events deletion hides stale latest feedback while preserving the existing latest-summary workflow", () => {
  const s = deleteWorkspace(); s.save(1, "First"); s.save(2, "Latest");
  assert.equal(s.component("SavedEventSummary").props.event.id, 2);
  s.open(); s.request(1); s.confirm();
  assert.equal(s.domain.events[0].id, 2); assert.equal(s.component("SavedEventSummary"), undefined);
  s.panel().onClose(); s.update(); s.save(3, "New latest");
  s.component("SavedEventSummary").props.onDelete(); s.update();
  assert.equal(s.component("DeleteEventConfirmation").props.event.id, 3);
  s.component("DeleteEventConfirmation").props.onCancel(); s.update();
  assert.equal(s.component("SavedEventSummary").props.event.id, 3);
  s.open(); s.request(3); s.confirm();
  assert.deepEqual(Array.from(s.domain.events, event => event.id), [2]);
  assert.equal(s.component("SavedEventSummary"), undefined); s.dispose();
});

test("Events deletion uses the existing autosave path once; Cancel and missing targets do not save", async () => {
  const calls = [], store = { async load() { return null; }, async save(record) { calls.push(JSON.parse(JSON.stringify(record))); }, async clear() {} };
  const s = deleteWorkspace(store); await s.settle(); s.seed(); await s.settle(); s.open();
  const initialWrites = calls.length, before = s.domain.events;
  s.request(7); await s.settle(); assert.equal(calls.length, initialWrites);
  s.cancel(); await s.settle(); assert.equal(s.domain.events, before); assert.equal(calls.length, initialWrites);
  s.request(7); s.confirm(); await s.settle();
  assert.equal(calls.length, initialWrites + 1);
  assert.deepEqual(calls.at(-1).session.events.map(event => event.id), [2, 11]);
  assert.equal(calls.at(-1).session.nextEventId, 12);
  s.request(2); assert(s.domain.deleteEvent(2)); s.update(); await s.settle();
  const afterExternalDelete = s.domain.events, writes = calls.length;
  assert.equal(s.panel().deletingEvent, undefined);
  const generic = nodes(s.panelUI(), n => n.type === s.components.DeleteEventConfirmation)[0];
  assert(s.h.render(s.components.DeleteEventConfirmation, generic.props));
  s.confirm(); await s.settle();
  assert.equal(s.panel().deletingEventId, null); assert.equal(s.domain.events, afterExternalDelete);
  assert.equal(calls.length, writes); assert.equal(s.domain.getSessionData().nextEventId, 12);
  s.panel().onRequestDelete(999); s.update(); await s.settle();
  assert.equal(s.panel().deletingEventId, null); assert.equal(calls.length, writes); s.dispose();
});

// Render the actual form and its handlers; model React's key-based mount boundary.
function mountEventForm(s) {
  let ctx, key, tree;
  const render = () => {
    const node = s.component("EventForm");
    if (!node) { if (ctx) s.h.dispose(ctx); ctx = undefined; tree = undefined; return; }
    if (!ctx || key !== node.key) {
      if (ctx) s.h.dispose(ctx);
      ctx = s.h.context(); key = node.key;
    }
    tree = s.h.render(s.components.EventForm, node.props, ctx);
  };
  const button = label => nodes(tree, n => n.type === "button" && text(n) === label)[0];
  const click = label => { const control = button(label); assert(control, label); assert(!control.props.disabled, label);
    control.props.onClick(); s.update(); render(); };
  const change = value => { nodes(tree, n => n.type === "textarea")[0].props.onChange({ currentTarget: { value } }); render(); };
  const submit = () => { tree.props.onSubmit({ preventDefault() {} }); s.update(); render(); };
  render();
  return { render, button, click, change, submit, get tree() { return tree; },
    get group() { return nodes(tree, n => n.props?.className === "workflow-step")[0]; },
    dispose() { if (ctx) s.h.dispose(ctx); } };
}

const editCases = [
  [{ type: "pass", subtype: "regular", outcome: "completed" }, { type: "pass", subtype: "long-ball", outcome: "incomplete" }],
  [{ type: "shot", outcome: "goal", bodyPart: "foot" }, { type: "shot", outcome: "blocked", bodyPart: "other" }],
  [{ type: "cross", outcome: "completed" }, { type: "cross", outcome: "incomplete" }],
  [{ type: "dribble", outcome: "successful" }, { type: "dribble", outcome: "unsuccessful" }],
  [{ type: "ball-control", outcome: "successful" }, { type: "ball-control", outcome: "unsuccessful" }],
  [{ type: "ball-loss" }, { type: "ball-loss" }],
  [{ type: "custom", description: "Original description" }, { type: "custom", description: "Edited description" }],
  [{ type: "goalkeeper", subtype: "save" }, { type: "goalkeeper", subtype: "catch" }],
  [{ type: "chance" }, { type: "chance" }],
  [{ type: "goal" }, { type: "goal" }],
  [{ type: "tackle", outcome: "won" }, { type: "tackle", outcome: "lost" }],
  [{ type: "interception" }, { type: "interception" }],
  [{ type: "clearance" }, { type: "clearance" }],
  [{ type: "ball-recovery" }, { type: "ball-recovery" }],
  [{ type: "aerial-duel", outcome: "won" }, { type: "aerial-duel", outcome: "lost" }],
];

for (const [initial, edited] of editCases) test(`${initial.type}: Events Edit uses real prefilled form, Cancel and Save with stable ID/time/type`, () => {
  const s = deleteWorkspace(), timestamp = 523.4812345678912;
  s.seed([
    { id: 2, timestamp: 10, playerId: 1, type: "goal" },
    { ...initial, id: 7, timestamp, playerId: 1 },
    { id: 11, timestamp: 800, playerId: 3, type: "goal" },
  ]);
  s.open(); s.panel().onEventTypeChange(initial.type); s.panel().onPlayerChange(1); s.update();
  const before = s.domain.events, original = before[1], nextId = s.domain.getSessionData().nextEventId;
  const time = s.h.media.currentTime;
  s.panel().onRequestEdit(7); s.update();
  assert.equal(s.h.media.currentTime, time); assert.equal(s.component("EventsPanel"), undefined);
  assert.equal(s.component("EventForm").props.initialEvent, original);
  assert.equal(s.component("EventForm").key, "edit-7");
  const form = mountEventForm(s);
  assert.equal(form.group.props["aria-label"], "Review event");
  assert(!form.button("Save").props.disabled);
  form.click("Back");
  assert.equal(nodes(form.group, n => n.props?.["aria-pressed"])[0].props.children, "#9 Kovács Péter");
  form.click("#7 Tóth Ádám"); form.click("Cancel");
  assert.equal(s.domain.events, before); assert.equal(s.domain.getSessionData().nextEventId, nextId);
  assert.equal(s.panel().selectedEventType, initial.type); assert.equal(s.panel().selectedPlayerId, 1);
  assert.equal(s.component("SavedEventSummary"), undefined);
  s.panel().onRequestEdit(7); s.update(); form.render();
  const definition = s.h.load("src/config/eventDefinitions.ts").EVENT_DEFINITIONS[initial.type];
  const t = s.h.load("src/i18n/translations.ts").english;
  form.click("Back");
  assert.equal(nodes(form.group, n => n.props?.["aria-pressed"])[0].props.children, "#9 Kovács Péter");
  for (const field of [...definition.fields].reverse()) {
    form.click("Back");
    if (field.type === "text") assert.equal(nodes(form.tree, n => n.type === "textarea")[0].props.value, initial.description);
    else {
      const selected = nodes(form.group, n => n.props?.["aria-pressed"])[0];
      assert.equal(text(selected), t(field.options.find(option => option.id === initial[field.id]).labelKey));
    }
  }
  for (const field of definition.fields) {
    if (field.type === "text") { form.change(`  ${edited.description}  `); form.click("Next"); }
    else form.click(t(field.options.find(option => option.id === edited[field.id]).labelKey));
  }
  form.click("#11 Nagy Bence");
  s.h.media.currentTime = 999.999;
  form.submit();
  assert.equal(s.component("EventForm"), undefined); assert(s.component("EventsPanel"));
  assert.equal(s.domain.events[0], before[0]); assert.equal(s.domain.events[2], before[2]);
  assert.deepEqual(JSON.parse(JSON.stringify(s.domain.events[1])), { ...edited, id: 7, timestamp, playerId: 2 });
  assert.equal(s.domain.getSessionData().nextEventId, nextId);
  assert.equal(s.panel().selectedEventType, initial.type); assert.equal(s.panel().selectedPlayerId, 1);
  assert(!s.panel().events.some(event => event.id === 7));
  if (s.panel().events.length === 0) {
    assert(text(s.panelUI()).includes("No events match these filters."));
    assert.equal(text(nodes(s.panelUI(), n => n.props?.role === "status")[0]), "· 0");
  }
  assert.equal(s.component("SavedEventSummary"), undefined);
  form.dispose(); s.dispose();
});

test("Edit A → Escape → Edit B remounts the form and rejects A's retained Save/Cancel callbacks", () => {
  const s = deleteWorkspace(); s.seed([
    { id: 2, timestamp: 10.381, type: "custom", description: "Event A", playerId: 1 },
    { id: 7, timestamp: 50.381, type: "custom", description: "Event B", playerId: 2 },
  ]); s.open();
  const before = s.domain.events;
  s.panel().onRequestEdit(2); s.update(); const old = s.component("EventForm"), form = mountEventForm(s);
  form.click("Back"); form.click("Back"); form.change("Unsaved A");
  s.h.press("Escape"); s.update(); form.render();
  assert(s.component("EventsPanel")); assert.equal(s.domain.events, before);
  s.panel().onRequestEdit(7); s.update(); form.render();
  assert.notEqual(s.component("EventForm").key, old.key);
  old.props.onSave(1, { type: "custom", description: "Stale save" }); old.props.onCancel(); s.update(); form.render();
  assert.equal(s.component("EventForm").props.initialEvent.id, 7); assert.equal(s.domain.events, before);
  form.click("Back");
  assert.equal(nodes(form.group, n => n.props?.["aria-pressed"])[0].props.children, "#11 Nagy Bence");
  form.click("Back"); assert.equal(nodes(form.tree, n => n.type === "textarea")[0].props.value, "Event B");
  form.click("Cancel"); form.dispose(); s.dispose();
});

test("historical player edit is explicit, preserves its reference and permits current roster reassignment", () => {
  const s = deleteWorkspace();
  s.seed([{ id: 7, timestamp: 50.381, type: "pass", playerId: 8, subtype: "regular", outcome: "completed" }]); s.open();
  s.panel().onRequestEdit(7); s.update(); const form = mountEventForm(s);
  assert(text(form.tree).includes("Previous player (no longer in roster)"));
  assert(!form.button("Save").props.disabled);
  form.click("Back");
  const historical = nodes(form.group, n => n.type === "button" && text(n) === "Previous player (no longer in roster)")[0];
  assert.equal(historical.props["aria-pressed"], true);
  assert(!text(form.group).includes("Unknown player"));
  form.click("Back"); form.click("Incomplete"); form.click("Previous player (no longer in roster)"); form.submit();
  assert.equal(s.domain.events[0].playerId, 8); assert.equal(s.domain.events[0].outcome, "incomplete");
  s.panel().onRequestEdit(7); s.update(); form.render();
  form.click("Back"); form.click("#11 Nagy Bence"); form.submit();
  assert.equal(s.domain.events[0].playerId, 2);
  s.panel().onRequestEdit(7); s.update(); form.render(); form.click("Back");
  assert(!text(form.group).includes("Previous player"));
  const before = s.domain.events;
  s.component("EventForm").props.onSave(8, { type: "pass", subtype: "regular", outcome: "completed" }); s.update(); form.render();
  assert.equal(s.domain.events, before); assert(s.component("EventForm").props.saveError);
  form.click("Cancel"); form.dispose(); s.dispose();
});

test("Custom historical edit preserves or explicitly removes player and rejects blank or overlong descriptions", () => {
  const s = deleteWorkspace(); s.seed([{ id: 7, timestamp: 50.381, type: "custom", playerId: 8, description: "Original" }], 12, []);
  s.open(); s.panel().onRequestEdit(7); s.update(); const form = mountEventForm(s);
  form.click("Back");
  assert.deepEqual(nodes(form.group, n => n.type === "button").map(text), ["No player", "Previous player (no longer in roster)"]);
  form.click("Back");
  for (const invalid of [" \t\n ", "x".repeat(161)]) {
    form.change(invalid);
    const textarea = nodes(form.tree, n => n.type === "textarea")[0];
    assert.equal(textarea.props["aria-invalid"], true);
    assert(nodes(form.tree, n => n.props?.id === textarea.props["aria-describedby"])[0]);
    assert.equal(form.button("Next").props.disabled, true);
    const before = s.domain.events; form.submit(); assert.equal(s.domain.events, before);
  }
  form.change(`  ${"x".repeat(160)}  `); form.click("Next");
  form.click("Previous player (no longer in roster)"); form.submit();
  assert.equal(s.domain.events[0].playerId, 8); assert.equal(s.domain.events[0].description, "x".repeat(160));
  s.panel().onRequestEdit(7); s.update(); form.render();
  form.click("Back"); form.click("No player"); form.submit();
  assert.equal(Object.hasOwn(s.domain.events[0], "playerId"), false);
  assert.equal(s.domain.events[0].id, 7); assert.equal(s.domain.events[0].timestamp, 50.381);
  assert.equal(s.domain.getSessionData().nextEventId, 12); form.dispose(); s.dispose();
});

test("Events edit uses normal autosave once and preserves filters; Cancel, validation and missing target do not save", async () => {
  const writes = [], store = { async load() { return null; }, async save(record) { writes.push(JSON.parse(JSON.stringify(record))); }, async clear() {} };
  const s = deleteWorkspace(store); await s.settle(); s.save(10, "Original"); await s.settle(); s.open();
  s.panel().onEventTypeChange("custom"); s.update();
  const before = s.domain.events, count = writes.length;
  s.panel().onRequestEdit(1); s.update(); const form = mountEventForm(s);
  form.click("Back"); form.click("Back"); form.change("Unsaved"); form.click("Cancel"); await s.settle();
  assert.equal(s.domain.events, before); assert.equal(writes.length, count);
  assert.equal(s.panel().selectedEventType, "custom");
  s.panel().onRequestEdit(1); s.update(); form.render();
  form.click("Back"); form.click("Back"); form.change("   "); form.submit(); await s.settle();
  assert.equal(s.domain.events, before); assert.equal(writes.length, count);
  form.change("  Edited  "); form.click("Next"); form.click("No player"); form.submit(); await s.settle();
  assert.equal(writes.length, count + 1); assert.equal(writes.at(-1).session.events[0].description, "Edited");
  assert.equal(writes.at(-1).session.nextEventId, 2);
  s.panel().onRequestEdit(1); s.update(); form.render();
  assert(s.domain.deleteEvent(1)); s.update(); await s.settle();
  const afterDelete = s.domain.events, afterDeleteWrites = writes.length;
  form.submit(); await s.settle(); form.render();
  assert.equal(s.domain.events, afterDelete); assert.equal(writes.length, afterDeleteWrites);
  assert.equal(s.domain.getSessionData().nextEventId, 2); assert(s.component("EventForm"));
  assert(text(nodes(form.tree, n => n.props?.role === "alert")[0]).includes("could not be saved"));
  assert.equal(s.component("SavedEventSummary"), undefined);
  form.click("Cancel"); assert(s.component("EventsPanel")); form.dispose(); s.dispose();
});

test("Events Edit guards drafts, pending Delete, Review, Exit and stale action callbacks", () => {
  const s = deleteWorkspace(); s.seed(); s.open(); const retained = s.panel(), before = s.domain.events;
  retained.onRequestEdit(999); s.update(); assert.equal(s.component("EventForm"), undefined);
  retained.onRequestEdit(7); retained.onRequestEdit(2); retained.onRequestDelete(2); s.update();
  assert.equal(s.component("EventForm").props.initialEvent.id, 7); assert.equal(s.component("EventsPanel"), undefined);
  retained.onRequestDelete(2); retained.onStartReview(); retained.onClose(); s.update();
  assert.equal(s.component("EventForm").props.initialEvent.id, 7); assert.equal(s.domain.events, before);
  s.h.press("Escape"); s.update(); s.panel().onClose(); s.update();
  s.component("EventButtons").props.onSelect("custom"); s.update();
  retained.onRequestEdit(7); s.update(); assert.equal(s.component("EventForm").props.initialEvent, undefined);
  s.h.press("Escape"); s.update(); s.open(); s.request(7); retained.onRequestEdit(2); s.update();
  assert.equal(s.panel().deletingEventId, 7); assert.equal(s.component("EventForm"), undefined); s.cancel();
  s.panel().onStartReview(); s.update(); retained.onRequestEdit(7); s.update();
  assert(s.component("ReviewControls")); assert.equal(s.component("EventForm"), undefined);
  const review = s.h.render(s.components.ReviewControls, s.component("ReviewControls").props);
  assert(!nodes(review, n => n.type === "button").some(n => ["Edit", "Delete"].includes(text(n))));
  s.h.press("Escape"); s.update(); s.open(); s.panel().onRequestEdit(7); s.update();
  const activeForm = s.component("EventForm").props, form = mountEventForm(s);
  form.click("Back"); form.click("#9 Kovács Péter");
  s.component("EventButtons").props.onExit(); s.update(); form.render();
  activeForm.onSave(1, { type: "pass", subtype: "regular", outcome: "completed" }); retained.onRequestEdit(2); s.update();
  assert(s.component("ExitAnalysisDialog")); assert.equal(s.domain.events, before);
  assert.equal(s.component("ExitAnalysisDialog").props.hasDraft, true);
  cancelAnalysisExit(s.h, s.update); form.render();
  assert.equal(s.component("EventForm").props.initialEvent.id, 7);
  assert(text(form.tree).includes("Kovács Péter"));
  form.click("Cancel"); form.dispose(); s.dispose();
});

test("confirmed Exit discards an Events edit draft and rejects retained Save without changing committed data", async () => {
  const s = deleteWorkspace(); s.seed(); s.open();
  const before = s.domain.events, allocator = s.domain.getSessionData().nextEventId;
  s.panel().onRequestEdit(7); s.update();
  const retained = s.component("EventForm").props, form = mountEventForm(s);
  form.click("Back"); form.click("Back"); form.click("Incomplete");
  s.component("EventButtons").props.onExit(); s.update();
  assert.equal(s.component("ExitAnalysisDialog").props.hasDraft, true);
  await confirmExit(s.h, s.update); form.render();
  assert.equal(s.component("EventForm"), undefined); assert.equal(s.component("EventsPanel"), undefined);
  retained.onSave(1, { type: "pass", subtype: "long-ball", outcome: "incomplete" }); s.update();
  assert.equal(s.domain.events, before); assert.equal(s.domain.getSessionData().nextEventId, allocator);
  form.dispose(); s.dispose();
});
