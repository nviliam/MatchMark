import { useEffect, useRef } from "react";
import { useTranslation } from "../i18n/useTranslation";

type Props = {
  hasDraft: boolean;
  busy: boolean;
  exportError: boolean;
  needsRiskAcceptance: boolean;
  autosaveUnavailable: boolean;
  onCancel: () => void;
  onConfirm: (exportBackup: boolean, acceptRisk?: boolean) => Promise<void>;
};

export default function ExitAnalysisDialog({ hasDraft, busy, exportError, needsRiskAcceptance,
  autosaveUnavailable, onCancel, onConfirm }: Props) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    cancelRef.current?.focus();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  useEffect(() => { if (needsRiskAcceptance) cancelRef.current?.focus(); }, [needsRiskAcceptance]);

  return <dialog ref={dialogRef} className="session-import-confirmation exit-analysis-dialog" aria-modal="true"
    aria-labelledby="exit-analysis-title" aria-describedby="exit-analysis-description"
    onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onCancel(); }}>
    <h2 id="exit-analysis-title">{t("exit.title")}</h2>
    <p id="exit-analysis-description">{t("exit.question")}</p>
    {hasDraft && <p>{t("exit.draft")}</p>}
    {(autosaveUnavailable || needsRiskAcceptance) && <p className="error-message" role="alert">{t("exit.unsaved")}</p>}
    {exportError && <p className="error-message" role="alert">{t("exit.exportError")}</p>}
    {busy && <p role="status">{t("exit.finishing")}</p>}
    <div className="session-import-confirmation-actions">
      <button type="button" disabled={busy} onClick={() => void onConfirm(true)}>{t("exit.export")}</button>
      <button type="button" disabled={busy} onClick={() => void onConfirm(false, needsRiskAcceptance)}>{t(needsRiskAcceptance ? "exit.anyway" : "exit.without")}</button>
      <button ref={cancelRef} type="button" autoFocus onClick={onCancel}>{t("common.cancel")}</button>
    </div>
  </dialog>;
}
