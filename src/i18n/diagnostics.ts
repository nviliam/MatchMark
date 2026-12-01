import type { TranslationKey } from "./en";
import type { Translate } from "./translations";

const keys: Record<string, TranslationKey> = {
  "Name is required.": "players.nameRequired",
  "Shirt number must be a whole number from 0 to 99, or left blank.": "players.numberInvalid",
  "Use a single key without Ctrl, Alt or Meta.": "shortcuts.modifiers",
  "Tab cannot be used as an event shortcut.": "shortcuts.tab",
  "Choose a single letter, number or symbol.": "shortcuts.single",
  "Session export failed. Please try again. Your current work is unchanged.": "session.exportError",
  "Video player": "video.group",
  "Selected video": "video.selected",
  "Your browser does not support video playback.": "video.unsupported",
  "Please select an MP4 or WebM video. Recommended format: MP4 (H.264).": "video.formatError",
  "This video could not be opened. Your current session has been kept. Please try again.": "video.openError",
  "This video could not be attached. Your imported session has been kept. Please try again.": "video.attachError",
  "This video could not be opened. Please choose it again. Your session has been kept.": "video.probeError",
  "This video could not be played. Your session has been kept. Please reattach a supported video.": "video.playRestoredError",
  "This video format or codec is not supported by your browser. For best compatibility, use an MP4 video encoded with H.264.": "video.codecError",
  "Use Reattach video to continue your imported session. Your session has been kept.": "video.useReattach",
  "Video metadata could not be read. Please choose another video. Your session has been kept.": "reattach.error"
};

// Canonical diagnostic messages stay internal; localize only at the UI boundary.
export function diagnosticText(message: string, t: Translate): string {
  const reserved = /^([234]) is reserved for Quick Seek\.$/.exec(message);
  if (reserved) return t("shortcuts.reserved", { key: reserved[1] });
  return keys[message] ? t(keys[message]) : message;
}
