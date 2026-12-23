import { useTranslation } from "./i18n/useTranslation";
import "./App.css";
import "./styles/panels.css";
import "./styles/eventWorkflow.css";
import "./styles/howToUse.css";
import "./styles/review.css";
import { useEffect, useState } from "react";

import LanguageSwitcher from "./components/LanguageSwitcher";
import matchmarkLogo from "./assets/branding/matchmark-logo.webp";
import VideoPlayer from "./components/VideoPlayer";
import {
  loadEventShortcuts,
  persistEventShortcuts,
} from "./config/eventShortcuts";

function App() {
  const { t } = useTranslation();
  const [isAnalysisActive, setIsAnalysisActive] = useState(false);
  const [eventShortcuts, setEventShortcuts] = useState(loadEventShortcuts);

  useEffect(() => {
    // Also replace corrupt/old storage with a complete, validated configuration on startup.
    persistEventShortcuts(eventShortcuts);
  }, [eventShortcuts]);

  return (
    <main className={isAnalysisActive ? "app app-analysis" : "app"}>
      {!isAnalysisActive && (
        <header className="app-header">
          <div className="brand-logo-container" aria-hidden="true">
            <img className="brand-logo" src={matchmarkLogo} width={1024} height={1024} alt="" />
          </div>
          <div>
            <h1>MatchMark</h1>
            <p>{t("app.tagline")}</p>
          </div>
          <LanguageSwitcher />
        </header>
      )}
      <VideoPlayer
        isAnalysisActive={isAnalysisActive}
        onAnalysisActiveChange={setIsAnalysisActive}
        eventShortcuts={eventShortcuts}
        onEventShortcutsChange={setEventShortcuts}
      />
    </main>
  );
}

export default App;
