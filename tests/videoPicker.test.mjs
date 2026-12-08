import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";

function setup(overrides = {}) {
  const h = createHarness();
  const Picker = h.load("src/components/VideoPicker.tsx").default;
  const Import = h.load("src/components/SessionImport.tsx").default;
  const Reattach = h.load("src/components/VideoReattachment.tsx").default;
  const Help = h.load("src/components/HowToUse.tsx").default;
  const calls = [];
  const props = {
    onSelectVideo: event => calls.push(["select", event]),
    onImportSession: session => calls.push(["import", session]),
    ...overrides,
  };
  const tree = h.render(Picker, props);
  return { tree, props, calls, Import, Reattach, Help };
}

test("default picker preserves landing copy, help placement, file attributes and Select/Import callbacks", () => {
  const s = setup();
  const picker = nodes(s.tree, node => node.props?.className === "video-picker panel")[0];
  assert(picker);
  assert(text(s.tree).includes("Choose a local video file to start tagging."));
  assert(text(s.tree).includes("Recommended format: MP4 (H.264)"));
  assert(text(s.tree).includes("Your video stays on your device. It is never uploaded to the cloud."));
  const help = nodes(s.tree, node => node.props?.className === "landing-help")[0];
  assert.equal(nodes(help, node => node.type === s.Help).length, 1);
  const actions = nodes(picker, node => node.props?.className === "video-picker-actions")[0];
  const choices = nodes(actions, node => node.type === "label" || node.type === s.Import);
  assert.equal(choices[0].type, "label");
  assert.equal(text(choices[0]), "New analysis");
  assert.equal(choices[0].props.className, "file-button button-primary");
  assert.equal(choices[1].type, s.Import);
  const input = nodes(choices[0], node => node.type === "input")[0];
  assert.equal(input.props.accept, ".mp4,.webm,video/mp4,video/webm");
  assert.equal(input.props["aria-describedby"], "video-format-hint");
  const event = { currentTarget: { files: [{ name: "match.mp4" }], value: "match.mp4" } };
  input.props.onChange(event);
  assert.equal(s.calls[0][1], event);
  assert.equal(event.currentTarget.value, "match.mp4");
  const imported = { schemaVersion: 1 };
  choices[1].props.onImport(imported);
  assert.deepEqual(s.calls[1], ["import", imported]);
  assert.equal(nodes(s.tree, node => node.type === s.Reattach).length, 0);
});

test("picker always renders full landing with help, Select video and Load analysis", () => {
  const s = setup();
  assert(nodes(s.tree, n => n.props?.className === "video-picker panel")[0]);
  assert.equal(nodes(s.tree, n => n.type === s.Help).length, 1);
  assert.equal(nodes(s.tree, n => n.type === s.Import).length, 1);
  assert.equal(nodes(s.tree, n => n.type === "input")[0].props["aria-label"], "New analysis");
  assert(!text(s.tree).includes("Resume analysis")); assert(!text(s.tree).includes("Change video"));
});

test("landing picker only forwards a load request and does not render an imported summary", () => {
  const s = setup(), imported = { schemaVersion: 1 };
  nodes(s.tree, n => n.type === s.Import)[0].props.onImport(imported);
  assert.deepEqual(s.calls, [["import", imported]]);
  assert.equal(nodes(s.tree, n => n.type === s.Reattach).length, 0);
  assert.equal(nodes(s.tree, n => n.props?.className === "session-imported").length, 0);
  assert(!text(s.tree).includes("saved events")); assert(!text(s.tree).includes("Expected video"));
});
test("new-video preparation hides the JSON boundary until preparation ends", () => {
  const s = setup({ isPreparingVideo: true });
  assert.equal(nodes(s.tree, n => n.type === s.Import).length, 0);
  assert.equal(nodes(s.tree, n => n.type === s.Help).length, 1);
  assert.equal(nodes(s.tree, n => n.type === "input").length, 1);
});
