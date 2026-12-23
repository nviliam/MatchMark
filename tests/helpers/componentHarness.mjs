// Runs component handlers with simulated hooks/media, not a DOM or browser renderer.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

const root = fileURLToPath(new URL("../../", import.meta.url));
export function createHarness(transformSource = source => source, globals = {}) {
  const cache = new Map(), listeners = new Set(), capturePhase = new Map();
  const presentationComponents = new Set();
  const contextValues = new Map();
  let current;
  const media = { currentTime: 0, duration: 1000, paused: true, error: null, pause() { this.paused = true; }, focus() {} };
  class Element { closest() { return null; } }
  const hooks = {
    createContext(defaultValue) { return { defaultValue, Provider: function Provider() {} }; },
    useContext(context) { return contextValues.has(context) ? contextValues.get(context) : context.defaultValue; },
    useState(initial) {
      const ctx = current, index = ctx.s++;
      if (!(index in ctx.states)) ctx.states[index] = typeof initial === "function" ? initial() : initial;
      return [ctx.states[index], value => { ctx.states[index] = typeof value === "function" ? value(ctx.states[index]) : value; }];
    },
    useRef(initial) { const ctx = current, index = ctx.r++; return ctx.refs[index] ??= { current: ctx.video && index === 0 ? media : initial }; },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps); },
    useMemo(fn, deps) {
      const ctx = current, index = ctx.m++, old = ctx.memos[index];
      if (!old || deps.some((value, i) => !Object.is(value, old.deps[i]))) ctx.memos[index] = { deps, value: fn() };
      return ctx.memos[index].value;
    },
    useEffect(fn, deps) {
      const ctx = current, index = ctx.e++, old = ctx.effects[index];
      if (!old || deps === undefined || deps.some((value, i) => !Object.is(value, old.deps[i]))) {
        ctx.jobs.push(() => { old?.cleanup?.(); ctx.effects[index] = { deps, cleanup: fn() }; });
      }
    },
  };
  function load(relative) {
    const filename = path.resolve(root, relative);
    if (cache.has(filename)) return cache.get(filename).exports;
    // Match Vite's static PNG/WebP imports without evaluating image bytes as JS.
    if ([".png", ".webp"].includes(path.extname(filename))) {
      const asset = { exports: { __esModule: true, default: "/" + path.relative(root, filename).split(path.sep).join("/") } };
      cache.set(filename, asset);
      return asset.exports;
    }
    const module = { exports: {} }; cache.set(filename, module);
    const source = transformSource(fs.readFileSync(filename, "utf8"), filename);
    const code = ts.transpileModule(source, { compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
    } }).outputText;
    const require = name => {
      if (name === "react") return hooks;
      if (name === "react/jsx-runtime") return jsx;
      const stem = path.resolve(path.dirname(filename), name);
      return load([stem, stem + ".ts", stem + ".tsx"].find(file => fs.existsSync(file)));
    };
    vm.runInNewContext(code, {
      exports: module.exports, require, HTMLElement: Element,
      window: {
        addEventListener: (_, fn, capture = false) => { listeners.add(fn); capturePhase.set(fn, capture); },
        removeEventListener: (_, fn) => { listeners.delete(fn); capturePhase.delete(fn); },
      },
      URL: { createObjectURL: () => "blob:video", revokeObjectURL() {} },
      ...globals,
    }, { filename });
    // Expand the stateless picker wrapper for existing workspace queries; its
    // stateful import, reattachment and help children remain shallow boundaries.
    if (filename === path.resolve(root, "src/components/VideoPicker.tsx")) {
      presentationComponents.add(module.exports.default);
    }
    return module.exports;
  }
  function expandPresentation(tree) {
    if (!tree || typeof tree !== "object") return tree;
    if (Array.isArray(tree)) return tree.map(expandPresentation);
    if (presentationComponents.has(tree.type)) return expandPresentation(tree.type(tree.props));
    if (!tree.props) return tree;
    return { ...tree, props: { ...tree.props, children: expandPresentation(tree.props.children) } };
  }
  const context = (video = false) => ({ video, states: [], refs: [], effects: [], memos: [] });
  function render(Component, props, ctx = context()) {
    current = ctx; ctx.s = ctx.r = ctx.e = ctx.m = 0; ctx.jobs = [];
    const result = Component(props); ctx.jobs.forEach(job => job()); return expandPresentation(result);
  }
  function press(key, extra = {}) {
    const event = { key, code: `Key${key.toUpperCase()}`, target: new Element(), defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() { this.propagationStopped = true; }, ...extra };
    for (const listener of [...listeners].sort((a, b) => Number(capturePhase.get(b)) - Number(capturePhase.get(a)))) {
      listener(event);
      if (event.propagationStopped) break;
    }
  }
  function dispose(ctx) { ctx.effects.forEach(effect => effect.cleanup?.()); }
  return { load, render, context, media, press, dispose, listeners, Element,
    provide: (context, value) => contextValues.set(context, value) };
}

export function nodes(tree, predicate) {
  if (!tree || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap(node => nodes(node, predicate));
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}
export function text(tree) {
  if (tree == null || typeof tree === "boolean") return "";
  if (typeof tree !== "object") return String(tree);
  return Array.isArray(tree) ? tree.map(text).join("") : text(tree.props?.children);
}
