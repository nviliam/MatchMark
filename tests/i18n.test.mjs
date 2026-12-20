import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { en } from "../src/i18n/en.ts";
import { hu } from "../src/i18n/hu.ts";
import { createTranslator } from "../src/i18n/translations.ts";
import { EVENT_DEFINITIONS, getEventLabel } from "../src/config/eventDefinitions.ts";
import { createEventDetails, formatEventDetails } from "../src/utils/events.ts";
import { createHarness, nodes, text } from "./helpers/componentHarness.mjs";
import { confirmExit } from "./helpers/exitAnalysis.mjs";

const plain = value => JSON.parse(JSON.stringify(value));
const tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const button = (tree, label) => nodes(tree, n => n.type === "button" && text(n) === label)[0];
function setLanguage(h, language) {
  h.provide(h.load("src/i18n/context.ts").TranslationContext,
    { language, t: h.load("src/i18n/translations.ts").createTranslator(language), setLanguage: () => {} });
}

test("literal translation calls resolve and retained lifecycle keys have runtime consumers", () => {
  const files = fs.readdirSync(new URL("../src/", import.meta.url), { recursive: true })
    .filter(p => /\.tsx?$/.test(p) && !/i18n[\\/](en|hu)\.ts$/.test(p));
  const source = files.map(p => fs.readFileSync(new URL(`../src/${p.replaceAll("\\", "/")}`, import.meta.url), "utf8")).join("\n");
  for (const [, key] of source.matchAll(/\bt\("([^"]+)"/g)) assert(Object.hasOwn(en, key), `Missing translation: ${key}`);
  for (const key of Object.keys(en).filter(k => /^(recovery|import|reattach|lifecycle|restore|exit|session|landing)\./.test(k))) {
    assert(source.includes(`"${key}"`), `Unused lifecycle key: ${key}`);
  }
});

for (const language of ["en", "hu"]) test(`help explains landing entry, portable backup, same-browser recovery and Exit in ${language}`, () => {
  const h = createHarness(); setLanguage(h, language);
  const t = createTranslator(language);
  const tree = h.render(h.load("src/components/HowToUsePanel.tsx").default, { onClose() {} });
  const copy = text(tree);
  assert.equal(nodes(tree, n => n.type === "h3").length, 6);
  assert.deepEqual(nodes(tree, n => n.type === "h3").map(text), language === "hu"
    ? ["1. Videó betöltése", "2. Játékosok hozzáadása", "3. Események tagelése", "4. Események visszanézése", "5. Mentés és folytatás", "6. Gyorsbillentyűk"]
    : ["1. Load a video", "2. Add players", "3. Tag events", "4. Review events", "5. Save and continue", "6. Shortcuts"]);
  const emphasis = nodes(tree, n => n.type === "strong").map(text);
  for (const key of ["landing.select", "session.import", "nav.players", "nav.session", "nav.events", "review.label"]) assert(emphasis.includes(t(key)), key);
  assert.equal(nodes(tree, n => n.props?.id === "how-to-use-intro").length, 0);
  assert.equal(tree.props["aria-describedby"], undefined);
  assert(copy.includes(language === "hu" ? "Ajánlott formátum: MP4 (H.264)." : "Recommended format: MP4 (H.264)."));
  assert(nodes(tree, n => n.type === "section").every(section => nodes(section, n => n.type === "p").length === 1));
  assert.equal(nodes(tree, n => n.type === "br").length, 0);
  assert(copy.includes(language === "hu" ? "nem töltődik fel szerverre" : "never uploaded to a server"));
  assert(!copy.includes("**")); assert(!/\{\w+\}/.test(copy));
  assert(!/export/i.test(copy));
  if (language === "en") assert(copy.includes("Under Save, you can save your current analysis as a separate JSON file."));
  for (const technical of ["IndexedDB", "schema", "recovery", "Munkamenet"]) assert(!copy.includes(technical));
  for (const obsolete of ["Resume analysis", "Change video", "Start fresh", "Previous session found", "Continue analysis", "Munkamenet"]) assert(!copy.includes(obsolete));
});

test("translation contract covers both languages, interpolation and every domain type/option without translating IDs", async () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(hu).sort());
  for (const [language, dictionary] of Object.entries({ en, hu })) {
    for (const [key, value] of Object.entries(dictionary)) assert(!/export/i.test(value), `${language}: obsolete copy in ${key}`);
  }
  for (const language of ["en", "hu"]) {
    const t = createTranslator(language);
    assert.equal(t("session.savedAt", { time: "16:42" }), language === "hu" ? "Helyben elmentve: 16:42" : "Saved locally at 16:42");
    assert(t("players.deleteTitle", { player: "$& {name} <test>" }).includes("$& {name} <test>"));
    assert.equal(t("options.goalkeeperSave"), language === "hu" ? "Védés" : "Save");
    assert.equal(t("common.save"), language === "hu" ? "Mentés" : "Save");
    for (const definition of Object.values(EVENT_DEFINITIONS)) {
      assert(getEventLabel(definition.id, t));
      for (const field of definition.fields) {
        assert(t(field.labelKey));
        for (const option of field.type === "options" ? field.options : []) assert(t(option.labelKey));
      }
    }
  }
  assert.equal(Object.keys(EVENT_DEFINITIONS).length, 15);
  assert.equal(getEventLabel("ball-recovery", createTranslator("hu")), "Labdaszerzés");
  const pass = createEventDetails("pass", "completed", null, "", "key-pass");
  assert.deepEqual(pass, { type: "pass", subtype: "key-pass", outcome: "completed" });
  assert.equal(formatEventDetails(pass, createTranslator("hu")), "Passz · Kulcspassz · Sikeres");
  assert.equal(formatEventDetails(pass, createTranslator("en")), "Pass · Key Pass · Completed");
});

function providerSetup(stored, { failRead = false, failWrite = false } = {}) {
  const writes = [], html = { lang: "en" };
  const h = createHarness((source, filename) => filename.endsWith(".css") ? "" : source,
    { document: { documentElement: html }, window: { addEventListener() {}, removeEventListener() {}, localStorage: {
    getItem(key) { if (failRead) throw Error("storage"); return key === "matchmark-language" ? stored : null; },
    setItem(key, value) { if (failWrite) throw Error("storage"); writes.push([key, value]); if (key === "matchmark-language") stored = value; },
  } } });
  const Provider = h.load("src/i18n/LanguageProvider.tsx").default;
  const Switcher = h.load("src/components/LanguageSwitcher.tsx").default;
  const context = h.load("src/i18n/context.ts").TranslationContext;
  let ctx = h.context();
  let value;
  const update = () => { value = h.render(Provider, { children: null }, ctx).props.value; h.provide(context, value); };
  update();
  return { h, get ctx() { return ctx; }, html, writes, update, get value() { return value; }, switcher: () => h.render(Switcher, {}),
    refresh() { h.dispose(ctx); ctx = h.context(); update(); } };
}

test("provider defaults to EN, exposes an accessible EN/HU switcher, persists only real changes and updates html lang", async () => {
  const s = providerSetup(null);
  assert.equal(s.value.language, "en"); assert.equal(s.html.lang, "en"); assert.deepEqual(s.writes, []);
  let tree = s.switcher(); assert.equal(tree.props.role, "group"); assert.equal(tree.props["aria-label"], "Interface language");
  assert.equal(button(tree, "EN").props["aria-pressed"], true);
  assert.equal(button(tree, "HU").props["aria-label"], "Magyar");
  button(tree, "HU").props.onClick(); s.update();
  assert.equal(s.html.lang, "hu"); assert.equal(s.value.t("nav.session"), "Mentés");
  assert.deepEqual(s.writes, [["matchmark-language", "hu"]]);
  button(s.switcher(), "HU").props.onClick(); s.update(); s.update(); assert.equal(s.writes.length, 1);
  // StrictMode effect replay may reapply lang, but must never persist on render.
  s.h.dispose(s.ctx); s.ctx.effects = []; s.update(); assert.equal(s.writes.length, 1);
  button(s.switcher(), "EN").props.onClick(); s.update();
  assert.equal(s.html.lang, "en"); assert.equal(s.writes.length, 2);
  s.h.dispose(s.ctx);
});

test("stored HU is restored; missing/invalid/denied localStorage falls back to English without browser-language detection", async () => {
  for (const stored of [null, "", "de", "HU", "hu"]) {
    const s = providerSetup(stored);
    assert.equal(s.value.language, stored === "hu" ? "hu" : "en"); assert.equal(s.writes.length, 0); s.h.dispose(s.ctx);
  }
  for (const options of [{ failRead: true }, { failWrite: true }, { failRead: true, failWrite: true }]) {
    const s = providerSetup(null, options); assert.equal(s.value.language, "en");
    assert.doesNotThrow(() => { s.value.setLanguage("hu"); s.update(); });
    assert.equal(s.value.language, "hu"); assert.equal(s.html.lang, "hu"); s.h.dispose(s.ctx);
  }
});

for (const language of ["en", "hu"]) test(`landing-only switcher selects ${language}, preserved in analysis, Review and after refresh`, async () => {
  const s = providerSetup(language === "hu" ? "en" : "hu"), { h } = s;
  const App = h.load("src/App.tsx").default;
  const names = ["LanguageSwitcher", "VideoPlayer", "EventButtons", "EventForm", "EventsPanel", "ReviewControls"];
  const components = Object.fromEntries(names.map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  const appCtx = h.context(), videoCtx = h.context(true);
  let app, tree;
  const component = name => nodes(tree, node => node.type === components[name])[0];
  function update() {
    app = h.render(App, {}, appCtx);
    const videoProps = nodes(app, node => node.type === components.VideoPlayer)[0].props;
    tree = h.render(components.VideoPlayer, { ...videoProps, recoveryStore: null }, videoCtx);
    return tree;
  }
  update();
  assert.equal(nodes(app, node => node.type === components.LanguageSwitcher).length, 1);
  button(s.switcher(), language.toUpperCase()).props.onClick(); s.update(); update();
  assert.equal(s.value.language, language);
  const landingCard = nodes(tree, n => n.props?.className === "video-picker panel")[0];
  assert.equal(nodes(landingCard, n => n.type === "p").length, 0);
  assert.equal(nodes(landingCard, n => n.props?.id === "video-format-hint").length, 0);
  nodes(tree, node => node.type === "input")[0].props.onChange({ currentTarget: {
    files: [{ name: "match.mp4", size: 12, type: "video/mp4" }], value: "",
  } }); update();
  nodes(tree, node => node.type === "video")[0].props.onLoadedMetadata(); update();
  assert.equal(nodes(app, node => node.type === components.LanguageSwitcher).length, 0);
  const controls = h.render(components.EventButtons, component("EventButtons").props);
  assert.equal(nodes(controls, node => node.type === components.LanguageSwitcher).length, 0);
  assert(nodes(controls, node => node.props?.className === "event-action-label").some(node => text(node) === (language === "hu" ? "Passz" : "Pass")));
  assert(button(controls, language === "hu" ? "Játékosok" : "Players"));
  assert(button(controls, language === "hu" ? "Mentés" : "Save"));
  assert(button(controls, language === "hu" ? "Gyorsbillentyűk" : "Shortcuts"));
  assert(!button(controls, "Billentyűparancsok"));
  component("EventButtons").props.onSelect("custom"); update();
  component("EventForm").props.onSave(undefined, { type: "custom", description: "Unchanged user text" }); update();
  component("EventButtons").props.onOpenEvents(); update();
  component("EventsPanel").props.onStartReview(); update();
  assert.equal(nodes(app, node => node.type === components.LanguageSwitcher).length, 0);
  const review = h.render(components.ReviewControls, component("ReviewControls").props);
  assert.equal(nodes(review, node => node.type === components.LanguageSwitcher).length, 0);
  assert(button(review, language === "hu" ? "Visszanézés bezárása" : "Exit Review"));
  component("ReviewControls").props.onExit(); update();
  await confirmExit(h, update);
  assert.equal(nodes(app, node => node.type === components.LanguageSwitcher).length, 1);
  assert.equal(s.value.language, language);
  h.dispose(videoCtx); h.dispose(appCtx);
  s.refresh();
  assert.equal(s.value.language, language); assert.equal(s.html.lang, language);
  assert.deepEqual(s.writes.filter(([key]) => key === "matchmark-language"), [["matchmark-language", language]]);
  h.dispose(s.ctx);
});

test("landing, player validation, EventForm drafts and Review labels update in place between EN and HU", async () => {
  const h = createHarness(), ctx = h.context(), players = [{ id: 2, name: "Player name", number: 9 }];
  const Picker = h.load("src/components/VideoPicker.tsx").default;
  const pickerProps = { hasVideo: false };
  assert(text(h.render(Picker, pickerProps)).includes("Choose a video to analyse"));
  setLanguage(h, "hu"); assert(text(h.render(Picker, pickerProps)).includes("Válassz videót az elemzéshez"));
  const Players = h.load("src/components/PlayersPanel.tsx").default;
  const props = { players, events: [] }; let tree = h.render(Players, props, ctx);
  nodes(tree, n => n.type === "form")[0].props.onSubmit({ preventDefault() {} }); tree = h.render(Players, props, ctx);
  assert(text(tree).includes("A név megadása kötelező."));
  assert.equal(nodes(tree, n => n.props?.className === "panel-close-button")[0].props["aria-label"], "Játékosok bezárása");
  setLanguage(h, "en"); tree = h.render(Players, props, ctx); assert(text(tree).includes("Name is required.")); h.dispose(ctx);
  const Form = h.load("src/components/EventForm.tsx").default, formCtx = h.context();
  const formProps = { players, pending: { type: "pass", timestamp: 15 }, disabled: false }; let form = h.render(Form, formProps, formCtx);
  button(form, "Key Pass").props.onClick(); form = h.render(Form, formProps, formCtx);
  setLanguage(h, "hu"); form = h.render(Form, formProps, formCtx);
  assert.equal(nodes(form, n => n.props?.className === "workflow-step")[0].props["aria-label"], "Eredmény");
  assert(text(form).includes("Kulcspassz")); assert(button(form, "Sikeres")); h.dispose(formCtx);
  const Review = h.load("src/components/ReviewControls.tsx").default;
  const review = h.render(Review, { players, event: { id: 4, type: "ball-recovery", playerId: 2, timestamp: 15 }, index: 0, total: 1 });
  assert(text(review).includes("Labdaszerzés")); assert(button(review, "Visszanézés bezárása")); assert(text(review).includes("Player name"));
});

test("shortcut capture errors retain stable event IDs and localize again when language changes", async () => {
  const h = createHarness(), ctx = h.context(), Panel = h.load("src/components/ShortcutsPanel.tsx").default;
  const props = { shortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS };
  let tree = h.render(Panel, props, ctx);
  nodes(tree, n => n.props?.["aria-label"] === "Change Shot shortcut")[0].props.onClick(); tree = h.render(Panel, props, ctx);
  h.press("q"); tree = h.render(Panel, props, ctx); assert(text(tree).includes("already assigned to Pass"));
  setLanguage(h, "hu"); tree = h.render(Panel, props, ctx); assert(text(tree).includes("már ehhez tartozik: Passz"));
  h.press("2"); tree = h.render(Panel, props, ctx); assert(text(tree).includes("gyors léptetéshez van fenntartva"));
  assert.equal(nodes(tree, n => n.props?.["aria-pressed"] === true).length, 1); h.dispose(ctx);
});

test("Session status, code-based import errors, recovery and reattachment are localized", async () => {
  const h = createHarness(); setLanguage(h, "hu");
  const Session = h.load("src/components/SessionPanel.tsx").default;
  const status = h.render(Session, { autosave: { state: "saved", savedAt: "2026-12-01T10:00:00Z" }, exportError: "" });
  assert.equal(text(nodes(status, n => n.type === "h2")[0]), "Mentés");
  assert(text(status).includes("Helyben elmentve:")); assert(button(status, "Elemzés mentése"));
  for (const language of ["en", "hu"]) {
    setLanguage(h, language);
    const failed = h.render(Session, { autosave: { state: "unavailable" },
      exportError: "Session export failed. Please try again. Your current work is unchanged." });
    assert(button(failed, language === "en" ? "Save analysis" : "Elemzés mentése"));
    assert.equal(text(nodes(failed, n => n.type === "h2")[0]), language === "en" ? "Save" : "Mentés");
    assert(text(failed).includes(language === "en" ? "The JSON file could not be saved." : "Az elemzés mentése sikertelen."));
    assert(!/export/i.test(text(failed)));
    for (const node of nodes(failed, n => n.props?.["aria-label"] || n.props?.title)) {
      assert(!/export/i.test(`${node.props["aria-label"] ?? ""} ${node.props.title ?? ""}`));
    }
  }
  const Import = h.load("src/components/SessionImport.tsx").default, ctx = h.context(); let tree = h.render(Import, {}, ctx);
  assert(button(tree, "Korábbi elemzés betöltése"));
  assert.equal(nodes(tree, n => n.type === "input")[0].props["aria-label"], "Elemzés betöltése JSON-fájlból");
  await nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: [{ text: async () => "bad JSON" }], value: "" } });
  tree = h.render(Import, {}, ctx); assert(text(tree).includes("Az elemzés nem tölthető be."));
  setLanguage(h, "en"); tree = h.render(Import, {}, ctx); assert(text(tree).includes("This analysis could not be loaded.")); h.dispose(ctx);
  setLanguage(h, "hu");
  const Card = h.load("src/components/LandingRecoveryCard.tsx").default;
  const cardCtx = h.context(), cardProps = { bootstrap: { state: "invalid" }, autosave: { state: "paused" }, lastSaved: null };
  let card = h.render(Card, cardProps, cardCtx);
  assert(text(card).includes("Egy korábban mentett elemzés nem állítható vissza."));
  button(card, "Helyi mentés törlése").props.onClick(); card = h.render(Card, cardProps, cardCtx);
  assert(button(card, "Elvetés")); assert(button(card, "Megtartás"));
  assert.equal(nodes(card, n => n.type === "dialog").length, 1); h.dispose(cardCtx);
  const Reattach = h.load("src/components/VideoReattachment.tsx").default;
  const reattach = h.render(Reattach, { expected: { fileName: "match.mp4", fileSize: 1, duration: 1 }, events: [] });
  assert(button(reattach, "Videó kiválasztása")); assert.equal(nodes(reattach, n => n.type === "input")[0].props["aria-label"], "Eredeti videó kiválasztása");
});

test("How to Use and an open screenshot preview switch to the matching localized assets", async () => {
  const h = createHarness(), ctx = h.context(), Help = h.load("src/components/HowToUsePanel.tsx").default;
  let guide = h.render(Help, {}, ctx); assert(text(guide).includes("How to use MatchMark"));
  setLanguage(h, "hu"); guide = h.render(Help, {}, ctx);
  assert(text(guide).includes("A MatchMark használata")); assert(text(guide).includes("6. Gyorsbillentyűk"));
  assert(text(guide).includes("5. Mentés és folytatás"));
  assert(text(guide).includes("A Mentés menüpont alatt külön JSON-fájlként"));
  assert(text(guide).includes("Korábbi elemzés betöltése"));
  const Screenshot = h.load("src/components/ExpandableScreenshot.tsx").default;
  const props = nodes(guide, n => n.type === Screenshot)[0].props;
  assert.equal(props.src, "/src/assets/how-to-use/01_hun.png"); assert(props.alt.includes("kezdőképernyője"));
  const previewCtx = h.context(); let preview = h.render(Screenshot, props, previewCtx);
  nodes(preview, n => n.type === "button")[0].props.onClick(); preview = h.render(Screenshot, props, previewCtx);
  assert.equal(nodes(preview, n => n.type === "dialog").length, 1); assert(button(preview, "Bezárás"));
  setLanguage(h, "en"); guide = h.render(Help, {}, ctx);
  const englishProps = nodes(guide, n => n.type === Screenshot)[0].props;
  preview = h.render(Screenshot, englishProps, previewCtx);
  assert.equal(nodes(preview, n => n.type === "dialog").length, 1);
  assert.equal(nodes(preview, n => n.type === "dialog")[0].props["aria-label"], "Larger image: Load a video");
  assert.equal(englishProps.src, "/src/assets/how-to-use/01_eng.png");
  assert.notEqual(englishProps.src, props.src);
  assert.equal(nodes(preview, n => n.type === "dialog")[0].props["aria-label"], "Larger image: Load a video");
  assert.equal(nodes(nodes(preview, n => n.type === "dialog")[0], n => n.type === "img")[0].props.src, englishProps.src); h.dispose(ctx); h.dispose(previewCtx);
});

function workspace(store, language = "en") {
  const h = createHarness(), ctx = h.context(true); setLanguage(h, language);
  const names = ["VideoPlayer", "EventButtons", "EventForm", "EventsPanel", "SessionPanel", "ReviewControls", "LandingRecoveryCard", "VideoReattachment"];
  const components = Object.fromEntries(names.map(name => [name, h.load(`src/components/${name}.tsx`).default]));
  let active = false, tree;
  const update = () => tree = h.render(components.VideoPlayer, { isAnalysisActive: active, onAnalysisActiveChange: value => active = value,
    eventShortcuts: h.load("src/config/eventShortcuts.ts").DEFAULT_EVENT_SHORTCUTS, recoveryStore: store }, ctx);
  const component = name => nodes(tree, n => n.type === components[name])[0];
  update();
  return { h, ctx, update, component, get tree() { return tree; },
    switchLanguage(language) { setLanguage(h, language); update(); },
    async settle() { await tick(); update(); await tick(); update(); },
    start() { nodes(tree, n => n.type === "input")[0].props.onChange({ currentTarget: { files: [{ name: "match.mp4", size: 12, type: "video/mp4" }], value: "" } }); update();
      nodes(tree, n => n.type === "video")[0].props.onLoadedMetadata(); update(); },
  };
}

test("programmatic language updates preserve active playback, panels, Review and autosave despite the landing-only control", async () => {
  let record = null, writes = 0;
  const store = { async load() { return record; }, async save(value) { record = plain(value); writes++; }, async clear() { record = null; } };
  const s = workspace(store); await s.settle(); s.start(); await s.settle();
  s.h.media.currentTime = 27.5; s.h.media.paused = false;
  for (const [type, details] of [["ball-recovery", { type: "ball-recovery" }], ["pass", { type: "pass", subtype: "long-ball", outcome: "completed" }]]) {
    s.component("EventButtons").props.onSelect(type); s.update();
    s.component("EventForm").props.onSave(1, details); s.update(); await s.settle();
  }
  s.component("EventButtons").props.onOpenSession(); s.update();
  const before = plain(record), beforeWrites = writes;
  s.switchLanguage("hu"); await s.settle(); assert(s.component("SessionPanel"));
  assert.equal(s.h.media.currentTime, 27.5); assert.equal(s.h.media.paused, false);
  assert.deepEqual(record, before); assert.equal(writes, beforeWrites);
  let exported; s.h.load("src/utils/session.ts").downloadSession = value => exported = value;
  s.component("SessionPanel").props.onExportSession();
  assert.equal(exported.events[0].type, "ball-recovery"); assert.equal(exported.events[1].subtype, "long-ball");
  assert.equal(exported.events[1].outcome, "completed");
  assert(!JSON.stringify(exported).includes("language")); assert(!JSON.stringify(record).includes("language"));
  s.component("SessionPanel").props.onClose(); s.update();
  s.component("EventButtons").props.onOpenEvents(); s.update();
  s.component("EventsPanel").props.onStartReview(); s.update();
  const review = s.component("ReviewControls").props, time = s.h.media.currentTime;
  s.switchLanguage("en"); await s.settle();
  assert.equal(s.component("ReviewControls").props.index, review.index); assert.equal(s.h.media.currentTime, time);
  assert.deepEqual(record, before); assert.equal(writes, beforeWrites); s.h.dispose(s.ctx);
  // Reload the landing preference independently of recovery/session data.
  const preference = providerSetup("en");
  button(preference.switcher(), "HU").props.onClick(); preference.update(); preference.refresh();
  assert.equal(preference.value.language, "hu");
  const recovered = workspace(store, preference.value.language); await recovered.settle();
  const Card = recovered.h.load("src/components/LandingRecoveryCard.tsx").default;
  const card = recovered.h.render(Card, recovered.component("LandingRecoveryCard").props);
  assert(text(card).includes("Legutóbbi automatikus mentés"));
  assert(button(card, "Folytatás")); assert(button(card, "Elvetés"));
  recovered.component("LandingRecoveryCard").props.recover(); recovered.update(); await recovered.settle();
  assert(recovered.component("VideoReattachment")); assert.deepEqual(record.session.events, before.session.events);
  assert.equal(preference.value.language, "hu");
  const Reattach = recovered.h.load("src/components/VideoReattachment.tsx").default;
  assert(button(recovered.h.render(Reattach, recovered.component("VideoReattachment").props), "Videó kiválasztása"));
  const count = writes; recovered.switchLanguage("en"); await recovered.settle(); assert.equal(writes, count);
  assert.deepEqual(record.session.events, before.session.events); recovered.h.dispose(recovered.ctx); preference.h.dispose(preference.ctx);
});

test("JSON roundtrips across EN/HU preserve event IDs, values, names and user text in both directions", async () => {
  const h = createHarness(), utils = h.load("src/utils/session.ts"), validator = h.load("src/utils/sessionImport.ts");
  const session = utils.createSessionSnapshot({ createdAt: "2026-12-01T10:00:00Z", exportedAt: "2026-12-01T10:01:00Z",
    video: { fileName: "meccs.mp4", fileSize: 12, duration: 50 }, nextPlayerId: 8, nextEventId: 5,
    players: [{ id: 7, name: "Kiss Péter" }], events: [{ id: 4, type: "custom", timestamp: 10, description: "Edzői megjegyzés" }] });
  for (const [from, to] of [["en", "hu"], ["hu", "en"]]) {
    setLanguage(h, from); const json = utils.serializeSession(session); setLanguage(h, to);
    const result = validator.parseSession(json); assert(result.valid); assert.deepEqual(plain(result.session), plain(session));
    assert.equal(h.load("src/utils/events.ts").formatEventDetails(result.session.events[0], h.load("src/i18n/translations.ts").createTranslator(to)),
      `${to === "hu" ? "Egyéni" : "Custom"} · Edzői megjegyzés`);
  }
});
