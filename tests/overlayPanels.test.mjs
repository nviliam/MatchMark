import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit } from "./helpers/exitAnalysis.mjs";

function setup() {
  const h = createHarness(), ctx = h.context(true);
  const names = ["VideoPlayer", "EventButtons", "ShortcutsPanel", "SessionPanel", "SessionImport", "EventForm", "EventsPanel", "PlayersPanel"];
  const components = Object.fromEntries(names.map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  const defaults = h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS;
  let active = false, shortcuts = { ...defaults }, tree, exported;
  h.load("src/utils/session.ts").downloadSession = value => exported = value;
  const update = () => tree = h.render(components.VideoPlayer, { isAnalysisActive: active,
    onAnalysisActiveChange: value => active = value, eventShortcuts: shortcuts,
    onEventShortcutsChange: value => shortcuts = value }, ctx);
  const component = name => nodes(tree, n => n.type === components[name])[0];
  const buttons = () => component("EventButtons").props;
  update();
  nodes(tree, n => n.type === "input" && n.props.accept?.includes("video/mp4"))[0].props.onChange({
    currentTarget: { files: [{ name: "match.mp4", type: "video/mp4", size: 20 }], value: "" },
  }); update(); nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata(); update();
  return { h, ctx, components, defaults, update, component, buttons,
    get tree() { return tree; }, get shortcuts() { return shortcuts; }, get exported() { return exported; } };
}

test("Events / Players / Shortcuts / Session menu opens exclusive named panels and restores the correct opener focus", async () => {
  const s = setup();
  const menu = s.h.render(s.components.EventButtons, s.buttons());
  const controls = nodes(menu, n => n.props?.className === "analysis-controls")[0];
  assert.deepEqual(nodes(controls, n => n.type === "button").map(text), ["Events", "Players", "Shortcuts", "Analysis", "Exit"]);
  assert.equal(nodes(menu, n => n.type === "button" && text(n) === "Settings").length, 0);
  for (const [name, open, ref, id] of [
    ["ShortcutsPanel", "onOpenShortcuts", "shortcutsButtonRef", "shortcuts-panel"],
    ["SessionPanel", "onOpenSession", "sessionButtonRef", "session-panel"],
  ]) {
    const focus = [];
    s.buttons()[ref].current = { focus: () => focus.push("opener") };
    s.buttons()[open](); s.update();
    const renderedMenu = s.h.render(s.components.EventButtons, s.buttons());
    const opener = nodes(renderedMenu, n => n.type === "button" && n.props["aria-controls"] === id)[0];
    assert.equal(opener.props["aria-expanded"], true);
    const panelCtx = s.h.context(); panelCtx.refs[0] = { current: { focus: () => focus.push("close") } };
    const panel = s.h.render(s.components[name], s.component(name).props, panelCtx);
    assert.deepEqual(focus, ["close"]);
    assert.equal(panel.props.role, "dialog");
    assert.equal(panel.props.id, id);
    assert(nodes(panel, n => n.props?.id === panel.props["aria-labelledby"])[0]);
    if (name === "ShortcutsPanel") {
      assert.equal(nodes(panel, n => n.type === s.components.SessionImport).length, 0);
      assert(!text(panel).includes("Export analysis"));
    } else {
      assert(!text(panel).includes("Reset to defaults"));
      assert.equal(nodes(panel, n => n.type === s.components.SessionImport).length, 0);
    }
    nodes(panel, n => n.props?.className === "panel-close-button")[0].props.onClick(); s.update();
    assert.equal(s.component(name), undefined); assert.deepEqual(focus, ["close", "opener"]);
    s.h.dispose(panelCtx);
    s.buttons()[open](); s.update(); s.h.press("Escape"); s.update();
    assert.equal(s.component(name), undefined); assert.deepEqual(focus, ["close", "opener", "opener"]);
  }
  for (const [open, name] of [["onOpenEvents", "EventsPanel"], ["onOpenPlayers", "PlayersPanel"],
    ["onOpenShortcuts", "ShortcutsPanel"], ["onOpenSession", "SessionPanel"], ["onOpenShortcuts", "ShortcutsPanel"]]) {
    s.buttons()[open](); s.update();
    for (const other of ["EventsPanel", "PlayersPanel", "ShortcutsPanel", "SessionPanel"]) assert.equal(Boolean(s.component(other)), other === name);
  }
  s.h.dispose(s.ctx);
});

test("Shortcuts editing/reset and capture Escape priority remain intact; Session also keeps Quick Seek active", async () => {
  const s = setup(); s.buttons().onOpenShortcuts(); s.update();
  const panelCtx = s.h.context(); let panel;
  const render = () => panel = s.h.render(s.components.ShortcutsPanel, s.component("ShortcutsPanel").props, panelCtx);
  const capture = () => { nodes(panel, n => n.props?.["aria-label"] === "Change Goal shortcut")[0].props.onClick(); render(); };
  render(); capture(); s.h.press("k"); s.update(); render();
  assert.equal(s.shortcuts.goal, "k"); assert.equal(s.component("EventForm"), undefined);
  capture(); s.h.press("Escape"); s.update(); render();
  assert(s.component("ShortcutsPanel")); assert(text(panel).includes("Changes apply immediately."));
  nodes(panel, n => n.type === "button" && text(n) === "Reset to defaults")[0].props.onClick(); s.update(); render();
  assert.deepEqual(JSON.parse(JSON.stringify(s.shortcuts)), JSON.parse(JSON.stringify(s.defaults)));
  s.h.press("Escape"); s.update(); assert.equal(s.component("ShortcutsPanel"), undefined); s.h.dispose(panelCtx);
  s.buttons().onOpenSession(); s.update();
  s.h.media.currentTime = 10; s.h.press("2", { code: "Digit2" }); s.update();
  assert.equal(s.h.media.currentTime, 11.2); assert(s.component("SessionPanel"));
  s.h.press(s.shortcuts.shot); s.update(); assert.equal(s.component("EventForm"), undefined);
  s.h.press("Escape"); s.update(); assert.equal(s.component("SessionPanel"), undefined);
  s.h.dispose(s.ctx); assert.equal(s.h.listeners.size, 0);
});

test("active Session panel offers export and autosave without an import entry point", async () => {
  const s = setup(); s.buttons().onSelect("custom"); s.update();
  s.component("EventForm").props.onSave(undefined, { type: "custom", description: "Saved event" }); s.update();
  s.buttons().onOpenSession(); s.update(); const panelCtx = s.h.context();
  const panel = s.h.render(s.components.SessionPanel, s.component("SessionPanel").props, panelCtx);
  assert.equal(nodes(panel, n => n.type === s.components.SessionImport).length, 0);
  assert.equal(s.component("SessionPanel").props.onImportSession, undefined);
  assert.equal(s.component("SessionImport"), undefined);
  nodes(panel, n => n.type === "button" && text(n) === "Export analysis")[0].props.onClick(); s.update();
  assert.equal(s.exported.events.length, 1); assert.equal(s.exported.events[0].description, "Saved event");
  s.component("SessionPanel").props.onClose(); s.update(); await confirmExit(s.h, s.update);
  assert(s.component("SessionImport")); s.h.dispose(panelCtx); s.h.dispose(s.ctx);
});
