import { useEffect, useRef } from "react";
import type { MatchMarkSession } from "../types/session";
import PanelCloseIcon from "./PanelCloseIcon";
import SessionImport from "./SessionImport";
import type { AutosaveStatus } from "../hooks/useSessionRecovery";

type Props = {
  onExportSession: () => void;
  onImportSession: (session: MatchMarkSession) => void;
  exportError: string;
  onClose: () => void;
  autosave: AutosaveStatus;
};

export default function SessionPanel({ onExportSession, onImportSession, exportError, onClose, autosave }: Props) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { closeButtonRef.current?.focus(); }, []);

  return <section className="session-panel" id="session-panel" role="dialog"
    aria-labelledby="session-panel-title" aria-describedby="session-panel-hint">
    <header className="session-panel-header">
      <h2 id="session-panel-title">Session</h2>
      <button className="panel-close-button" ref={closeButtonRef} type="button" aria-label="Close session" onClick={onClose}>
        <PanelCloseIcon />
      </button>
    </header>
    <p className="session-panel-hint" id="session-panel-hint">
      Export your analysis to a local JSON file or import a previously saved session.
    </p>
    <div className="session-panel-content">
      <section className="session-autosave" aria-labelledby="session-autosave-title">
        <h3 id="session-autosave-title">Autosave</h3>
        <p role="status" aria-live="polite" aria-atomic="true">
          {autosave.state === "saved" ? `Saved locally at ${new Date(autosave.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : autosave.state === "saving" ? "Saving..." : autosave.state === "checking" ? "Checking..."
            : autosave.state === "unavailable" ? "Autosave unavailable" : "Ready for local recovery"}
        </p>
        {autosave.state === "unavailable" && <p>Use Export session to create a manual backup.</p>}
      </section>
      <div className="session-export">
        <button type="button" onClick={onExportSession}>Export session</button>
        {exportError && <p className="error-message" role="alert">{exportError}</p>}
      </div>
      <SessionImport onImport={onImportSession} />
    </div>
  </section>;
}
