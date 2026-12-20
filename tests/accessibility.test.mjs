import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";

// These assert markup and handlers, not native focus, Tab containment or screen-reader output.
function importSetup() {
  const h = createHarness(), ctx = h.context(), applied = [];
  const Component = h.load("src/components/SessionImport.tsx").default;
  const session = h.load("src/utils/session.ts").createSessionSnapshot({
    players: [], events: [], nextPlayerId: 1, nextEventId: 1,
    createdAt: "2026-11-13T10:00:00Z", exportedAt: "2026-11-13T11:00:00Z",
    video: { fileName: "match.mp4", fileSize: 123, duration: 100 },
  });
  let tree;
  const update = () => tree = h.render(Component, { onImport: value => applied.push(value) }, ctx);
  update();
  const read = async () => {
    await nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: {
      files: [{ text: async () => JSON.stringify(session) }], value: "session.json",
    } }); update();
  };
  return { read, update, applied, dispose: () => h.dispose(ctx), get tree() { return tree; } };
}

test("landing JSON selection stages validated data through named controls without a modal", async () => {
  const s = importSetup();
  const launcher = nodes(s.tree, n => n.type === "button" && text(n) === "Load analysis")[0];
  assert(launcher.props.ref); assert.equal(launcher.props.type, "button");
  const input = nodes(s.tree, n => n.type === "input")[0];
  assert.equal(input.props["aria-label"], "Load analysis JSON"); assert.equal(input.props.accept, ".json,application/json");
  await s.read(); assert.equal(s.applied.length, 1);
  assert.equal(nodes(s.tree, n => n.type === "dialog").length, 0); s.dispose();
});
test("Cancel during JSON reading prevents a late result from staging and restores the named launcher", async () => {
  const s = importSetup(); let returned = 0;
  nodes(s.tree, n => n.type === "button")[0].props.ref.current = { focus() { returned++; } };
  const pending = s.read(); s.update();
  assert(nodes(s.tree, n => n.props?.role === "status")[0]);
  nodes(s.tree, n => n.type === "button" && text(n) === "Cancel")[0].props.onClick(); s.update();
  await pending; assert.equal(s.applied.length, 0);
  assert.equal(nodes(s.tree, n => n.type === "dialog").length, 0);
  assert.equal(nodes(s.tree, n => n.type === "button" && text(n) === "Load analysis")[0].props.disabled, false); s.dispose();
  assert.equal(returned, 1);
});
test("player validation marks only the invalid input and links its stable error description", () => {
  const h = createHarness(), ctx = h.context();
  const Component = h.load("src/components/PlayersPanel.tsx").default;
  let tree, saved = 0;
  const update = () => tree = h.render(Component, {
    players: [], events: [], onAdd() { saved++; return true; }, onUpdate() {}, onDelete() {}, onClose() {},
  }, ctx);
  const input = name => nodes(tree, n => n.type === "input" && n.props.name === name)[0];
  const submit = () => { nodes(tree, n => n.type === "form")[0].props.onSubmit({ preventDefault() {} }); update(); };
  update(); submit();
  assert.equal(input("playerName").props["aria-invalid"], true);
  assert.equal(input("shirtNumber").props["aria-invalid"], false);
  assert.equal(input("playerName").props["aria-describedby"], "add-player-error");
  assert.equal(text(nodes(tree, n => n.props?.id === "add-player-error")[0]), "Name is required.");
  input("playerName").props.onChange({ currentTarget: { value: "Player" } }); update();
  input("shirtNumber").props.onChange({ currentTarget: { value: "100" } }); update(); submit();
  assert.equal(input("playerName").props["aria-invalid"], false);
  assert.equal(input("shirtNumber").props["aria-invalid"], true);
  assert.equal(input("shirtNumber").props["aria-describedby"], "add-player-error");
  const error = nodes(tree, n => n.props?.id === input("shirtNumber").props["aria-describedby"])[0];
  assert.equal(error.props.role, "alert");
  assert(text(error).includes("0 to 99"));
  for (const name of ["playerName", "shirtNumber"]) {
    const label = nodes(tree, n => n.type === "label" && nodes(n, child => child === input(name)).length > 0)[0];
    assert(label); assert(input(name).props.ref);
  }
  assert.equal(saved, 0);
  input("shirtNumber").props.onChange({ currentTarget: { value: "9" } }); update();
  assert.equal(input("shirtNumber").props["aria-invalid"], false);
  assert.equal(input("shirtNumber").props["aria-describedby"], undefined);
  h.dispose(ctx);
});

test("Saved status region contains only confirmation text while Edit and Delete remain outside", () => {
  const h = createHarness(), Component = h.load("src/components/SavedEventSummary.tsx").default;
  const tree = h.render(Component, {
    event: { id: 1, type: "custom", timestamp: 10, description: "Saved note" }, players: [],
    disabled: false, onEdit() {}, onDelete() {},
  });
  const status = nodes(tree, n => n.props?.role === "status")[0];
  assert.equal(text(status), "Saved");
  assert.equal(nodes(status, n => ["button", "input", "a"].includes(n.type)).length, 0);
  assert.deepEqual(nodes(tree, n => n.type === "button").map(text), ["Edit", "Delete"]);
});

for (const language of ["en", "hu"]) test(`Events Delete has a contextual name and confirmation initially focuses Cancel in ${language}`, () => {
  const h = createHarness();
  h.provide(h.load("src/i18n/context.ts").TranslationContext,
    { language, t: h.load("src/i18n/translations.ts").createTranslator(language), setLanguage() {} });
  const event = { id: 17, type: "pass", timestamp: 754.381, playerId: 1, subtype: "regular", outcome: "completed" };
  const List = h.load("src/components/EventList.tsx").default;
  const tree = h.render(List, { events: [event], players: [], disabled: false, deletingEventId: event.id,
    onSeek() {}, onRequestDelete() {} });
  const remove = nodes(tree, n => n.props?.className === "event-delete-button")[0];
  assert.equal(text(remove), language === "hu" ? "Törlés" : "Delete");
  assert.equal(remove.props["aria-label"], language === "hu" ? "Passz törlése – 12:34" : "Delete Pass at 12:34");
  assert.equal(remove.props["aria-expanded"], true);
  const edit = nodes(tree, n => n.props?.className === "event-edit-button")[0];
  assert.equal(text(edit), language === "hu" ? "Szerkesztés" : "Edit");
  assert.equal(edit.props["aria-label"], language === "hu" ? "Passz szerkesztése – 12:34" : "Edit Pass at 12:34");
  const Confirmation = h.load("src/components/DeleteEventConfirmation.tsx").default, ctx = h.context();
  let focused = 0;
  ctx.refs[0] = { current: { focus() { focused++; } } };
  const confirmation = h.render(Confirmation, { event, inPanel: true, disabled: false, onCancel() {}, onConfirm() {} }, ctx);
  assert.equal(confirmation.props.role, "group");
  assert.equal(confirmation.props.id, remove.props["aria-controls"]);
  assert.equal(confirmation.props["aria-label"], language === "hu" ? "Törlöd ezt az eseményt?" : "Delete this event?");
  const buttons = nodes(confirmation, n => n.type === "button");
  assert.deepEqual(buttons.map(text), language === "hu" ? ["Mégse", "Törlés"] : ["Cancel", "Delete"]);
  assert.equal(buttons[0].props.ref, ctx.refs[0]); assert.equal(focused, 1);
  assert.equal(nodes(confirmation, n => n.type === "dialog").length, 0);
  h.dispose(ctx);
});

for (const [label, remainingIds, expected] of [
  ["Cancel", [2, 7, 11], 7],
  ["Escape", [2, 7, 11], 7],
  ["Save", [2, 7, 11], 7],
  ["filtered-out event", [2, 11], 11],
  ["missing next row", [2], 2],
  ["empty filtered list", [], "close"],
]) test(`Events edit focus returns once to a stable control after ${label}`, () => {
  const h = createHarness(), ctx = h.context(), focused = [];
  const Panel = h.load("src/components/EventsPanel.tsx").default, List = h.load("src/components/EventList.tsx").default;
  const events = [2, 7, 11].map(id => ({ id, type: "goal", timestamp: id, playerId: 1 }));
  let handled = 0;
  const props = { events, players: [], totalEventCount: events.length, selectedEventType: "all", selectedPlayerId: "all",
    disabled: false, deletingEventId: null, editFocusIds: null, onClose() {}, onSeek() {}, onStartReview() {},
    onEventTypeChange() {}, onPlayerChange() {}, onRequestEdit() {}, onRequestDelete() {}, onCancelDelete() {}, onConfirmDelete() {},
    onEditFocusHandled() { handled++; props.editFocusIds = null; } };
  const tree = h.render(Panel, props, ctx);
  nodes(tree, n => n.props?.className === "panel-close-button")[0].props.ref.current = { focus() { focused.push("close"); } };
  const list = nodes(tree, n => n.type === List)[0];
  for (const id of [2, 7, 11]) list.props.onEditButtonRef(id, { focus() { focused.push(id); } });
  props.events = events.filter(event => remainingIds.includes(event.id)); props.editFocusIds = [7, 11, 2];
  h.render(Panel, props, ctx); assert.deepEqual(focused, [expected]); assert.equal(handled, 1);
  h.render(Panel, props, ctx); assert.deepEqual(focused, [expected]); assert.equal(handled, 1);
  h.dispose(ctx);
});

for (const language of ["en", "hu"]) test(`historical-player edit is named, saveable and initially focused in ${language}`, () => {
  const h = createHarness(), ctx = h.context(), focused = [];
  const t = h.load("src/i18n/translations.ts").createTranslator(language);
  h.provide(h.load("src/i18n/context.ts").TranslationContext, { language, t, setLanguage() {} });
  ctx.refs[0] = { current: { focus() { focused.push("review"); } } };
  const Form = h.load("src/components/EventForm.tsx").default;
  const event = { id: 7, type: "goal", timestamp: 12.381, playerId: 8 };
  const props = { players: [], pending: event, initialEvent: event, disabled: false, onSave() {}, onCancel() {} };
  let tree = h.render(Form, props, ctx);
  const expected = language === "hu" ? "Korábbi játékos (már nincs a keretben)" : "Previous player (no longer in roster)";
  assert(text(tree).includes(expected));
  assert.equal(nodes(tree, n => n.type === "button" && text(n) === t("common.save"))[0].props.disabled, false);
  assert.deepEqual(focused, ["review"]);
  const group = nodes(tree, n => n.props?.className === "workflow-step")[0];
  assert.equal(group.props.tabIndex, -1); assert.equal(group.props.ref, ctx.refs[0]);
  nodes(tree, n => n.type === "button" && text(n) === t("common.back"))[0].props.onClick();
  tree = h.render(Form, props, ctx);
  const option = nodes(tree, n => n.type === "button" && text(n) === expected)[0];
  assert.equal(option.props["aria-pressed"], true); assert.equal(option.props.disabled, false);
  h.dispose(ctx);
});

test("edit text validation retains field descriptions and focus; rejected Save focuses its inline error", () => {
  const h = createHarness(), ctx = h.context(), focused = [];
  ctx.refs[0] = { current: { focus() { focused.push("step"); } } };
  ctx.refs[1] = { current: { focus() { focused.push("description"); } } };
  ctx.refs[2] = { current: { focus() { focused.push("error"); } } };
  const Form = h.load("src/components/EventForm.tsx").default;
  const event = { id: 7, type: "custom", timestamp: 12.381, description: "Original" };
  const props = { players: [], pending: event, initialEvent: event, disabled: false, onSave() {}, onCancel() {} };
  let tree;
  const render = () => tree = h.render(Form, props, ctx);
  const back = () => { nodes(tree, n => n.type === "button" && text(n) === "Back")[0].props.onClick(); render(); };
  render(); back(); back();
  assert.equal(focused.at(-1), "description");
  const textarea = nodes(tree, n => n.type === "textarea")[0];
  assert.equal(textarea.props.ref, ctx.refs[1]);
  textarea.props.onChange({ currentTarget: { value: "   " } }); render();
  const invalid = nodes(tree, n => n.type === "textarea")[0];
  assert.equal(invalid.props["aria-invalid"], true);
  const hint = nodes(tree, n => n.props?.id === invalid.props["aria-describedby"])[0];
  assert(text(hint).includes("required"));
  props.saveError = "This event could not be saved. Cancel and try again."; render();
  const error = nodes(tree, n => n.props?.role === "alert")[0];
  assert.equal(error.props.tabIndex, -1); assert.equal(error.props.ref, ctx.refs[2]);
  assert.equal(focused.at(-1), "error"); h.dispose(ctx);
});

for (const [label, targetId, remainingIds, expected] of [
  ["Cancel", 7, [2, 7, 11], 7],
  ["middle deletion", 7, [2, 11], 11],
  ["first deletion", 2, [7, 11], 7],
  ["last deletion", 11, [2, 7], 7],
  ["empty list", 7, [], "close"],
]) test(`Events focus returns to the appropriate visible control after ${label}`, () => {
  const h = createHarness(), ctx = h.context(), Panel = h.load("src/components/EventsPanel.tsx").default;
  const List = h.load("src/components/EventList.tsx").default, focused = [];
  const events = [2, 7, 11].map(id => ({ id, type: "goal", timestamp: id, playerId: 1 }));
  const props = { events, players: [], totalEventCount: events.length, selectedEventType: "all", selectedPlayerId: "all",
    disabled: false, deletingEventId: null, onClose() {}, onSeek() {}, onStartReview() {},
    onEventTypeChange() {}, onPlayerChange() {}, onRequestDelete() {}, onCancelDelete() {}, onConfirmDelete() {} };
  let tree = h.render(Panel, props, ctx);
  nodes(tree, n => n.props?.className === "panel-close-button")[0].props.ref.current = { focus() { focused.push("close"); } };
  const list = nodes(tree, n => n.type === List)[0];
  for (const id of [2, 7, 11]) list.props.onDeleteButtonRef(id, { focus() { focused.push(id); } });
  props.deletingEventId = targetId; props.deletingEvent = events.find(event => event.id === targetId);
  tree = h.render(Panel, props, ctx);
  assert.equal(focused.length, 0);
  props.events = events.filter(event => remainingIds.includes(event.id));
  props.totalEventCount = props.events.length; props.deletingEventId = null;
  h.render(Panel, props, ctx);
  assert.deepEqual(focused, [expected]);
  h.render(Panel, props, ctx); assert.deepEqual(focused, [expected]);
  h.dispose(ctx);
});

for (const duration of [100, 50]) test(`reattach ${duration === 100 ? "match" : "mismatch"} provides reading feedback and safe decision controls`, () => {
  const h = createHarness(), ctx = h.context(), Component = h.load("src/components/VideoReattachment.tsx").default;
  const expected = { fileName: "match.mp4", fileSize: 123, duration: 100 }; let tree, attached = 0;
  const update = () => tree = h.render(Component, { expected, events: [], onCancel() {}, onAttach() { attached++; return true; } }, ctx);
  update(); const launcherRef = nodes(tree, n => n.type === "button")[0].props.ref;
  nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: [{ name: "match.mp4", type: "video/mp4", size: 123 }], value: "" } }); update();
  const reading = nodes(tree, n => n.props?.role === "status")[0]; assert.equal(reading.props.tabIndex, -1); assert(reading.props.ref);
  nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata({ currentTarget: { duration } }); update();
  assert.equal(nodes(tree, n => n.type === "dl").length, 0);
  assert.equal(nodes(tree, n => n.type === "button" && text(n) === "Continue analysis").length, 0);
  if (duration === 100) { assert.equal(attached, 1); assert.equal(nodes(tree, n => n.props?.className?.includes("video-match-result")).length, 0); }
  else {
    assert.equal(attached, 0);
    const warning = nodes(tree, n => n.props?.className?.includes("video-match-result"))[0];
    assert(nodes(warning, n => n.props?.id === warning.props["aria-labelledby"])[0]);
    const choices = nodes(warning, n => n.type === "button"); assert.deepEqual(choices.map(text), ["Choose another video", "Use this video anyway"]);
    assert(choices[0].props.ref); assert.equal(choices[1].props.autoFocus, undefined);
    choices[0].props.onClick(); update(); assert.equal(nodes(tree, n => n.type === "button")[0].props.ref, launcherRef);
  }
  h.dispose(ctx);
});

test("non-modal panels retain named close buttons, while visible Review controls need no redundant labels", () => {
  const h = createHarness();
  const common = { players: [], events: [], onClose() {} };
  for (const [name, props] of [
    ["EventsPanel", { ...common, totalEventCount: 0, selectedEventType: "all", selectedPlayerId: "all" }],
    ["PlayersPanel", common],
    ["ShortcutsPanel", { shortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS, onChange() {}, onClose() {} }],
    ["SessionPanel", { onExportSession() {}, onImportSession() {}, exportError: "", onClose() {}, autosave: { state: "saved", savedAt: "2026-12-01T10:00:00Z" } }],
  ]) {
    const ctx = h.context(), Component = h.load(`src/components/${name}.tsx`).default;
    const tree = h.render(Component, props, ctx);
    assert.equal(tree.props.role, "dialog");
    assert.equal(tree.props["aria-modal"], undefined);
    assert(nodes(tree, n => n.props?.id === tree.props["aria-labelledby"])[0]);
    const close = nodes(tree, n => n.props?.className === "panel-close-button")[0];
    assert(close.props["aria-label"].startsWith("Close "));
    assert.equal(close.props.type, "button");
    h.dispose(ctx);
  }
  const Review = h.load("src/components/ReviewControls.tsx").default;
  const tree = h.render(Review, { event: { type: "custom", description: "Note", timestamp: 0 }, players: [], index: 0, total: 1 });
  for (const button of nodes(tree, n => n.type === "button")) {
    assert(text(button)); assert.equal(button.props["aria-label"], undefined);
  }
  const Icon = h.load("src/components/PanelCloseIcon.tsx").default;
  assert.equal(h.render(Icon, {}).props["aria-hidden"], "true");
});
