import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TranslationContext } from "./context";
import { createTranslator, loadLanguage, persistLanguage, type Language } from "./translations";

export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<Language>(loadLanguage);
  const currentLanguage = useRef(language);
  const setLanguage = useCallback((next: Language) => {
    if ((next !== "en" && next !== "hu") || currentLanguage.current === next) return;
    currentLanguage.current = next;
    persistLanguage(next);
    updateLanguage(next);
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const value = useMemo(() => ({ language, setLanguage, t: createTranslator(language) }), [language, setLanguage]);
  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}
