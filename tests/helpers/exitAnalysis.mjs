import assert from "node:assert/strict";
import { nodes } from "./componentHarness.mjs";

export function cancelExit(h, update) {
  const Dialog = h.load("src/components/ExitAnalysisDialog.tsx").default;
  const entry = nodes(update(), n => n.type === Dialog)[0];
  assert(entry, "Exit analysis dialog must be open");
  entry.props.onCancel(); update();
}

export async function confirmExit(h, update, exportBackup = false, acceptRisk = true) {
  const Dialog = h.load("src/components/ExitAnalysisDialog.tsx").default;
  let tree = update(), entry = nodes(tree, n => n.type === Dialog)[0];
  if (!entry) {
    const Buttons = h.load("src/components/EventButtons.tsx").default;
    nodes(tree, n => n.type === Buttons)[0].props.onExit(); tree = update();
    entry = nodes(tree, n => n.type === Dialog)[0];
  }
  assert(entry, "Exit analysis dialog must be open");
  await entry.props.onConfirm(exportBackup, acceptRisk); update();
}
