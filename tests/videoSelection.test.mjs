import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit, cancelExit } from "./helpers/exitAnalysis.mjs";

function setup() {
  let fail = false, serial = 0, active = false, tree, exported;
  const released = [];
  const h = createHarness(undefined, { URL: {
    createObjectURL() {
      if (fail) throw new Error("Object URL unavailable");
      return `blob:video-${++serial}`;
    },
    revokeObjectURL(url) { released.push(url); },
  } });
  const ctx = h.context(true);
  const components = Object.fromEntries(["VideoPlayer", "EventButtons", "EventForm", "PlayersPanel", "EventsPanel", "SessionPanel"]
    .map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  h.load("src/utils/session.ts").downloadSession = session => exported = session;
  const update = () => tree = h.render(components.VideoPlayer, {
    isAnalysisActive: active, onAnalysisActiveChange: value => active = value,
    eventShortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS,
  }, ctx);
  const component = name => nodes(tree, node => node.type === components[name])[0];
  const video = () => nodes(tree, node => node.type === "video")[0];
  const select = (name = "new.mp4") => {
    nodes(tree, node => node.type === "input" && node.props.type === "file")[0].props.onChange({
      currentTarget: { files: [{ name, type: "video/mp4", size: 123 }], value: name },
    });
    update();
  };
  const ready = () => { video().props.onLoadedMetadata(); update(); };

  const snapshot = () => {
    component("EventButtons").props.onOpenSession(); update();
    component("SessionPanel").props.onExportSession(); update();
    const result = JSON.parse(JSON.stringify(exported));
    delete result.exportedAt;
    component("SessionPanel").props.onClose(); update();
    return result;
  };
  update(); select("old.mp4"); ready();
  component("EventButtons").props.onOpenPlayers(); update();
  assert(component("PlayersPanel").props.onAdd("Added player", "18")); update();
  const player = component("PlayersPanel").props.players.at(-1);
  component("PlayersPanel").props.onClose(); update();
  h.media.currentTime = 24.5;
  component("EventButtons").props.onSelect("goal"); update();
  component("EventForm").props.onSave(player.id, { type: "goal" }); update();
  const before = snapshot();
  // The initial probe has been released; the independently owned active URL lives on.
  assert.deepEqual(released, ["blob:video-1"]);
  released.length = 0;
  component("EventButtons").props.onOpenEvents(); update();
  component("EventsPanel").props.onEventTypeChange("goal");
  component("EventsPanel").props.onPlayerChange(player.id); update();
  component("EventsPanel").props.onClose(); update();
  component("EventButtons").props.onSelect("shot"); update();
  const pending = component("EventForm").props.pending;
  component("EventButtons").props.onExit(); update();
  return { h, ctx, released, before, pending, update, component, video, select, ready, snapshot,
    failNext: () => { fail = true; }, get tree() { return tree; } };
}

test("Exit Cancel preserves video, filters, committed data and the unfinished event", () => {
  const s = setup();
  const old = s.video(), pending = s.pending;
  assert.equal(s.component("EventForm").props.pending, pending); assert(s.component("EventForm").props.disabled);
  cancelExit(s.h, s.update);
  assert.equal(s.video().props.src, old.props.src); assert.equal(s.component("EventForm").props.pending, pending);
  assert(!s.component("EventForm").props.disabled); assert.deepEqual(s.released, []);
  s.component("EventForm").props.onCancel(); s.update(); assert.deepEqual(s.snapshot(), s.before);
  s.component("EventButtons").props.onOpenEvents(); s.update();
  assert.equal(s.component("EventsPanel").props.selectedEventType, "goal");
  assert.equal(s.component("EventsPanel").props.selectedPlayerId, s.before.events[0].playerId);
  s.h.dispose(s.ctx); assert.deepEqual(s.released, ["blob:video-2"]);
});

test("confirmed Exit releases video; successful New resets events and retains roster policy", async () => {
  const s = setup(); await confirmExit(s.h, s.update);
  assert.equal(s.video(), undefined); assert.equal(s.component("EventForm"), undefined);
  assert.deepEqual(s.released, ["blob:video-2"]);
  s.select(); assert.equal(s.video().props.src, "blob:video-3");
  assert.equal(s.component("EventForm"), undefined);
  assert.equal(nodes(s.tree, n => n.type === "button" && text(n) === "Resume analysis").length, 0);
  s.ready(); assert.equal(s.video().props.src, "blob:video-4");
  const after = s.snapshot();
  assert.deepEqual(after.events, []); assert.deepEqual(after.players, s.before.players);
  assert.equal(after.nextPlayerId, s.before.nextPlayerId); assert.equal(after.nextEventId, 1);
  assert.equal(after.video.fileName, "new.mp4");
  s.component("EventButtons").props.onOpenEvents(); s.update();
  assert.equal(s.component("EventsPanel").props.selectedEventType, "all");
  assert.equal(s.component("EventsPanel").props.selectedPlayerId, "all");
  s.h.dispose(s.ctx); assert.deepEqual(s.released, ["blob:video-2", "blob:video-3", "blob:video-4"]);
});
