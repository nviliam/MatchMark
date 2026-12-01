import { diagnosticText } from "../i18n/diagnostics";
import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef } from "react";
import type { MatchMarkSession } from "../types/session";
import PanelCloseIcon from "./PanelCloseIcon";
import SessionImport from "./SessionImport";
import { localeFor } from "../i18n/translations";
import type { AutosaveStatus } from "../hooks/useSessionRecovery";

type Props = {
  onExportSession: () => void;
  onImportSession: (session: MatchMarkSession) => void;
  exportError: string;
  onClose: () => void;
  autosave: AutosaveStatus;
};

export default function SessionPanel({ onExportSession, onImportSession, exportError, onClose, autosave }: Props) {
  const { t, language } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { closeButtonRef.current?.focus(); }, []);

  return <section className="session-panel" id="session-panel" role="dialog"
    aria-labelledby="session-panel-title" aria-describedby="session-panel-hint">
    <header className="session-panel-header">
      <h2 id="session-panel-title">{t("nav.session")}</h2>
      <button className="panel-close-button" ref={closeButtonRef} type="button" aria-label={t("session.close")} onClick={onClose}>
        <PanelCloseIcon />
      </button>
    </header>
    <p className="session-panel-hint" id="session-panel-hint">{t("session.hint")}</p>
    <div className="session-panel-content">
      <section className="session-autosave" aria-labelledby="session-autosave-title">
        <h3 id="session-autosave-title">{t("session.autosave")}</h3>
        <p role="status" aria-live="polite" aria-atomic="true">
          {autosave.state === "saved" ? t("session.savedAt", { time: new Date(autosave.savedAt).toLocaleTimeString(localeFor(language), { hour: "2-digit", minute: "2-digit" }) })
            : autosave.state === "saving" ? t("session.saving") : autosave.state === "checking" ? t("session.checking")
            : autosave.state === "unavailable" ? t("session.unavailable") : t("session.ready")}
        </p>
        {autosave.state === "unavailable" && <p>{t("session.backupHint")}</p>}
      </section>
      <div className="session-export">
        <button type="button" onClick={onExportSession}>{t("session.export")}</button>
        {exportError && <p className="error-message" role="alert">{diagnosticText(exportError, t)}</p>}
      </div>
      <SessionImport onImport={onImportSession} />
    </div>
  </section>;
}
