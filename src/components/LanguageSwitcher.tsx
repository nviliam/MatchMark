import { useTranslation } from "../i18n/useTranslation";

export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useTranslation();
  return <div className="language-switcher" role="group" aria-label={t("language.group")}>
    <button type="button" lang="en" aria-label={t("language.en")} aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
    <span aria-hidden="true">|</span>
    <button type="button" lang="hu" aria-label={t("language.hu")} aria-pressed={language === "hu"} onClick={() => setLanguage("hu")}>HU</button>
  </div>;
}
