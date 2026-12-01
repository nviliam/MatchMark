import { en, type TranslationKey } from "./en.ts";
import { hu } from "./hu.ts";

export type Language = "en" | "hu";
export type TranslationValues = Readonly<Record<string, string | number>>;
export type Translate = (key: TranslationKey, values?: TranslationValues) => string;
export const LANGUAGE_STORAGE_KEY = "matchmark-language";
export const localeFor = (language: Language) => language === "hu" ? "hu-HU" : "en-GB";

export function createTranslator(language: Language): Translate {
  const dictionary = language === "hu" ? hu : en;
  return (key, values) => dictionary[key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    values && Object.hasOwn(values, name) ? String(values[name]) : placeholder);
}

export const english = createTranslator("en");

export function loadLanguage(): Language {
  try { return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === "hu" ? "hu" : "en"; }
  catch { return "en"; }
}

export function persistLanguage(language: Language): void {
  try { window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language); }
  catch { /* Runtime language remains usable when storage is denied. */ }
}
