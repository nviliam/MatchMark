import { createContext } from "react";
import { english, type Language, type Translate } from "./translations";

export type TranslationContextValue = { language: Language; setLanguage: (language: Language) => void; t: Translate };
export const TranslationContext = createContext<TranslationContextValue>({ language: "en", setLanguage() {}, t: english });
