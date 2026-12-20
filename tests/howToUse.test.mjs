import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit } from "./helpers/exitAnalysis.mjs";

function mountPanel(h, props = {}, modal = {
  open: false,
  showModal() { this.open = true; },
  close() { this.open = false; },
}) {
  const Panel = h.load("src/components/HowToUsePanel.tsx").default;
  const ctx = h.context();
  ctx.refs[0] = { current: modal };
  const rawTree = h.render(Panel, { onClose() {}, ...props }, ctx);
  const Screenshot = h.load("src/components/ExpandableScreenshot.tsx").default;
  // Render initial thumbnail markup for content checks only. Dialog/focus behavior
  // is tested separately as handlers, and native stacking still needs a browser.
  function expandThumbnails(node) {
    if (!node || typeof node !== "object") return node;
    if (Array.isArray(node)) return node.map(expandThumbnails);
    if (node.type === Screenshot) return h.render(Screenshot, node.props, h.context());
    return node.props ? { ...node, props: { ...node.props, children: expandThumbnails(node.props.children) } } : node;
  }
  const tree = expandThumbnails(rawTree);
  return { tree, rawTree, modal, ctx, Panel };
}

test("landing separates How to use from Select video and Import session, and restores full landing help after confirmed Exit", async () => {
  const h = createHarness(), ctx = h.context(true);
  const Video = h.load("src/components/VideoPlayer.tsx").default;
  const Help = h.load("src/components/HowToUse.tsx").default;
  const Import = h.load("src/components/SessionImport.tsx").default;
  const { DEFAULT_EVENT_SHORTCUTS } = h.load("src/config/eventShortcuts.ts");
  let active = false, tree;
  const update = () => tree = h.render(Video, { isAnalysisActive: active,
    onAnalysisActiveChange: value => active = value, eventShortcuts: DEFAULT_EVENT_SHORTCUTS }, ctx);
  update();
  const actions = nodes(tree, n => n.props?.className === "video-picker-actions")[0];
  const children = nodes(actions, n => n.type === "label" || n.type === Help || n.type === Import);
  assert.deepEqual(children.map(n => n.type), ["label", Import]);
  const helpPlacement = nodes(tree, n => n.props?.className === "landing-help")[0];
  assert.equal(nodes(helpPlacement, n => n.type === Help).length, 1);
  assert.equal(text(children[0]), "New analysis");
  assert(children[0].props.className.includes("button-primary"));
  const input = nodes(tree, n => n.type === "input")[0];
  assert.equal(input.props.type, "file");
  assert.equal(input.props.accept, ".mp4,.webm,video/mp4,video/webm");
  assert.equal(input.props["aria-describedby"], undefined);
  assert(text(tree).includes("Choose a video to analyse"));
  assert(!text(tree).includes("Recommended format: MP4 (H.264)"));
  assert(!text(tree).includes("Your video stays on your device. It is never uploaded to the cloud."));

  const helpCtx = h.context();
  let help = h.render(Help, {}, helpCtx);
  const launcher = nodes(help, n => n.type === "button")[0];
  assert.equal(text(launcher), "How to use");
  assert.equal(launcher.props.type, "button");
  assert.equal(launcher.props["aria-haspopup"], "dialog");
  launcher.props.onClick(); help = h.render(Help, {}, helpCtx);
  assert(!active); assert.equal(h.media.currentTime, 0);
  const Panel = h.load("src/components/HowToUsePanel.tsx").default;
  nodes(help, n => n.type === Panel)[0].props.onClose();
  help = h.render(Help, {}, helpCtx);
  assert.equal(nodes(help, n => n.type === Panel).length, 0);

  // Selecting a video still invokes the original upload/readiness handlers.
  input.props.onChange({ currentTarget: { value: "match.mp4", files: [{ name: "match.mp4", type: "video/mp4" }] } });
  update();
  nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata(); update();
  assert(active); assert.equal(nodes(tree, n => n.type === Help).length, 0);
  await confirmExit(h, update);
  assert(!active); assert.equal(nodes(tree, n => n.type === Help).length, 1);
  assert.equal(nodes(tree, n => n.type === "video").length, 0);
  assert.equal(nodes(tree, n => n.type === "button" && text(n) === "Resume analysis").length, 0);
  h.dispose(helpCtx); h.dispose(ctx); assert.equal(h.listeners.size, 0);
});

for (const action of ["Close", "Escape"]) test(`${action} closes the native help modal and returns focus without global Escape listeners`, async () => {
  const h = createHarness(), Help = h.load("src/components/HowToUse.tsx").default;
  const launcherCtx = h.context();
  const events = [];
  const modal = {
    open: false,
    showModal() { this.open = true; events.push("showModal"); },
    close() { this.open = false; events.push("close"); },
  };
  launcherCtx.refs[0] = { current: { focus() { assert(!modal.open); events.push("focus launcher"); } } };
  let help = h.render(Help, {}, launcherCtx);
  assert.equal(nodes(help, n => n.type === "button")[0].props["aria-expanded"], false);
  nodes(help, n => n.type === "button")[0].props.onClick();
  help = h.render(Help, {}, launcherCtx);
  const Panel = h.load("src/components/HowToUsePanel.tsx").default;
  const panelProps = nodes(help, n => n.type === Panel)[0].props;
  const { tree, ctx } = mountPanel(h, panelProps, modal);
  assert(modal.open); assert.equal(tree.type, "dialog");
  assert.equal(tree.props["aria-modal"], "true");
  assert.equal(tree.props["aria-labelledby"], "how-to-use-title");
  assert.equal(tree.props["aria-describedby"], undefined);
  assert.equal(nodes(tree, n => n.props?.id === "how-to-use-intro").length, 0);
  assert.equal(nodes(help, n => n.type === "button")[0].props["aria-controls"], tree.props.id);
  const close = nodes(tree, n => n.type === "button" && text(n) === "Close")[0];
  assert(close.props.autoFocus);
  assert.equal(nodes(tree, n => n.props?.className === "how-to-use-content")[0].props.tabIndex, 0);
  // Dialog clicks cannot bubble into the surrounding landing card.
  let stopped = false;
  tree.props.onClick({ stopPropagation() { stopped = true; } });
  assert(stopped); assert(modal.open);
  if (action === "Close") close.props.onClick();
  else {
    let prevented = false, cancelStopped = false;
    tree.props.onCancel({ preventDefault() { prevented = true; }, stopPropagation() { cancelStopped = true; } });
    assert(prevented); assert(cancelStopped);
  }
  help = h.render(Help, {}, launcherCtx);
  assert(!modal.open); assert.equal(nodes(help, n => n.type === Panel).length, 0);
  assert.equal(nodes(help, n => n.type === "button")[0].props["aria-expanded"], false);
  assert.deepEqual(events, ["showModal", "close", "focus launcher"]);
  h.dispose(ctx); h.dispose(launcherCtx);
  assert.equal(h.listeners.size, 0);
});

test("help has six numbered sections, short paragraphs and no extra event-saving chapter", () => {
  const h = createHarness(), { tree, ctx } = mountPanel(h);
  assert.deepEqual(nodes(tree, n => n.type === "h3").map(text), [
    "1. Load a video", "2. Add players", "3. Tag events", "4. Review events", "5. Save and continue", "6. Shortcuts",
  ]);
  const sections = nodes(tree, n => n.type === "section");
  assert.equal(sections.length, 6);
  assert(sections.every(section => nodes(section, n => n.type === "p").length === 1));
  assert.equal(nodes(tree, n => n.type === "br").length, 0);
  for (const obsolete of ["Save current event", "Current event saving", "Keyboard shortcuts", "IndexedDB", "schema", "recovery"]) assert(!text(tree).includes(obsolete));
  const seek = nodes(tree, n => n.props?.["aria-labelledby"] === "how-to-use-quick-seek")[0];
  assert.deepEqual(nodes(seek, n => n.type === "strong").map(text), ["2–4", "Shift + 2–4", "Shortcuts"]);
  assert(text(seek).includes("move forward")); assert(text(seek).includes("move backwards"));
  assert.equal(nodes(tree, n => n.type === "input" || n.type === "video").length, 0);
  h.dispose(ctx);
});

test("save guide explains local autosave, portable JSON and selecting the original video again", () => {
  const h = createHarness(), { tree, ctx } = mountPanel(h);
  const save = nodes(tree, n => n.props?.["aria-labelledby"] === "how-to-use-save")[0];
  assert.equal(nodes(save, n => n.type === "p").length, 1);
  assert.deepEqual(nodes(save, n => n.type === "strong").map(text), ["Save"]);
  for (const phrase of ["JSON file", "another browser or on another computer", "select the original video file", "events stored in the JSON file", "latest autosaved analysis from the start screen"]) assert(text(save).includes(phrase));
  assert.equal(nodes(save, n => n.type === "img")[0].props.src, "/src/assets/how-to-use/05_eng.png");
  h.dispose(ctx);
});

test("player setup comes before tagging and event details stay in the tagging chapter", () => {
  const h = createHarness(), { tree, ctx } = mountPanel(h);
  const players = nodes(tree, n => n.props?.["aria-labelledby"] === "how-to-use-players")[0];
  assert.equal(text(nodes(players, n => n.type === "h3")[0]), "2. Add players");
  assert(text(players).includes("add the players you want to analyse")); assert(text(players).includes("edit existing ones"));
  const tag = nodes(tree, n => n.props?.["aria-labelledby"] === "how-to-use-tag-events")[0];
  assert(text(tag).includes("(or use a shortcut)"));
  assert(text(tag).includes("Events can be edited or deleted later."));
  assert(text(tag).includes("Add the details, assign a player, then save the event."));
  assert(text(tag).includes("when you select the event"));
  h.dispose(ctx);
});

for (const language of ["en", "hu"]) test(`five chapter screenshots follow the ${language} language and Shortcuts stays text-only`, () => {
  const h = createHarness();
  h.provide(h.load("src/i18n/context.ts").TranslationContext,
    { language, t: h.load("src/i18n/translations.ts").createTranslator(language) });
  const { tree, ctx } = mountPanel(h);
  const images = nodes(tree, n => n.type === "img");
  assert.deepEqual(images.map(image => image.props.src), [1, 2, 3, 4, 5].map(i => `/src/assets/how-to-use/0${i}_${language === "hu" ? "hun" : "eng"}.png`));
  const sections = nodes(tree, n => n.type === "section");
  for (let i = 0; i < 5; i++) {
    assert.equal(nodes(sections[i], n => n.type === "img")[0].props.src, images[i].props.src);
    assert.equal(sections[i].props.children[1].type, "figure");
  }
  assert.equal(nodes(sections[5], n => n.type === "figure" || n.type === "img").length, 0);
  assert.equal(text(nodes(sections[5], n => n.type === "h3")[0]), language === "hu" ? "6. Gyorsbillentyűk" : "6. Shortcuts");
  assert.equal(text(nodes(sections[5], n => n.type === "p")[0]), language === "hu"
    ? "A 2–4 gombokkal gyorsabban lépegethetsz előre, a Shift + 2–4-gyel pedig visszafelé. A többi gyorsbillentyű bármikor állítható a Gyorsbillentyűk menüpontban."
    : "Use the 2–4 keys to move forward more quickly, and Shift + 2–4 to move backwards. You can change the other shortcuts at any time in the Shortcuts menu.");
  assert.deepEqual(nodes(sections[5], n => n.type === "strong").map(text),
    ["2–4", "Shift + 2–4", language === "hu" ? "Gyorsbillentyűk" : "Shortcuts"]);
  assert.equal(nodes(tree, n => n.type === "figcaption").length, 0);
  assert(images.every(image => image.props.alt && image.props.loading === "lazy" && image.props.decoding === "async"));
  h.dispose(ctx);
});

test("missing retained screenshots show honest fallback slots without broken images", () => {
  const h = createHarness((source, filename) => filename.endsWith(path.join("how-to-use", "screenshots.ts")) ? "export const howToUseScreenshots = {};" : source);
  const { tree, ctx, modal } = mountPanel(h);
  assert.equal(nodes(tree, n => n.type === "figure").length, 5);
  assert.equal(nodes(tree, n => n.type === "img").length, 0);
  assert.equal(nodes(tree, n => n.type === "figcaption" && text(n).includes("Screenshot to be added.")).length, 5);
  assert(modal.open); h.dispose(ctx); assert(!modal.open); assert.equal(h.listeners.size, 0);
});

test("a partial manifest retains descriptive alt text and fallbacks only for the selected screenshots", () => {
  const h = createHarness((source, filename) => filename.endsWith(path.join("how-to-use", "screenshots.ts")) ? 'export const howToUseScreenshots = {en: {"review-events": "/assets/test-review.png"}};' : source);
  const { tree, ctx } = mountPanel(h);
  const images = nodes(tree, n => n.type === "img");
  assert.deepEqual(images.map(image => image.props.src), ["/assets/test-review.png"]);
  assert.equal(images[0].props.alt, "Reviewing and filtering events");
  assert.equal(nodes(tree, n => n.type === "figcaption").length, 4);
  h.dispose(ctx);
});
