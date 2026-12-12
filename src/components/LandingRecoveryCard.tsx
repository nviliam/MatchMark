import { useEffect, useRef, useState, type Ref } from "react";
import { useTranslation } from "../i18n/useTranslation";
import { formatRecoveryTimestamp } from "../utils/recoveryTimestamp";
import type { useSessionRecovery } from "../hooks/useSessionRecovery";

type Props = Pick<ReturnType<typeof useSessionRecovery>, "bootstrap" | "autosave" | "lastSaved" | "recover" | "discard"> & {
  continueRef?: Ref<HTMLButtonElement>;
  onDiscarded?: () => void;
};

export default function LandingRecoveryCard({ bootstrap, autosave, lastSaved, recover, discard, continueRef, onDiscarded }: Props) {
  const { t } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const keepRef = useRef<HTMLButtonElement | null>(null);
  const discardRef = useRef<HTMLButtonElement | null>(null);
  const returnToLanding = useRef(false);
  const invalid = bootstrap.state === "invalid";
  const busy = bootstrap.state === "discarding";
  const saving = autosave.state === "saving";

  useEffect(() => {
    if (!confirm) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    keepRef.current?.focus();
    return () => { if (dialog?.open) dialog.close(); };
  }, [confirm]);

  useEffect(() => {
    if (returnToLanding.current && !busy && !lastSaved && !invalid) {
      returnToLanding.current = false;
      onDiscarded?.();
    }
  }, [busy, lastSaved, invalid, onDiscarded]);

  function close() {
    dialogRef.current?.close();
    setConfirm(false);
    discardRef.current?.focus();
  }

  if (bootstrap.state === "checking") return <p role="status">{t("recovery.checking")}</p>;
  if (!lastSaved && !invalid && !busy) return saving ? <p role="status">{t("session.saving")}</p> : null;

  return <section className="landing-recovery panel" aria-labelledby="landing-recovery-title">
    <h2 id="landing-recovery-title">{busy ? t("recovery.discarding") : invalid ? t("recovery.invalidLanding") : t("recovery.latest")}</h2>
    {lastSaved && <p className="landing-recovery-metadata">
      <time dateTime={lastSaved.savedAt} aria-label={t("recovery.savedAt", { time: formatRecoveryTimestamp(lastSaved.savedAt) })}>
        {formatRecoveryTimestamp(lastSaved.savedAt)}
      </time>
      <span aria-hidden="true"> · </span>
      <span className="landing-recovery-filename" title={t("recovery.video", { fileName: lastSaved.session.video.fileName })}>
        {lastSaved.session.video.fileName}
      </span>
    </p>}
    {invalid && <p>{t("session.paused")}</p>}
    {(busy || saving) && <p role="status">{busy ? t("recovery.discarding") : t("session.saving")}</p>}
    {autosave.state === "unavailable" && <p role="status">{t("session.unavailable")}</p>}
    <div className="landing-recovery-actions">
      {lastSaved && !invalid && <button ref={continueRef} type="button" className="button-primary" disabled={busy || saving} onClick={recover}>{t("recovery.continue")}</button>}
      <button ref={discardRef} type="button" disabled={busy || saving} onClick={() => setConfirm(true)}>
        {invalid ? t("recovery.discardLocal") : t("recovery.discardAction")}
      </button>
    </div>
    {confirm && <dialog ref={dialogRef} className="analysis-confirmation" aria-modal="true"
      aria-labelledby="discard-recovery-title" aria-describedby="discard-recovery-description"
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) close(); }}>
      <h3 id="discard-recovery-title">{t("recovery.discardTitle")}</h3>
      <p id="discard-recovery-description">{t("recovery.discardDescription")}</p>
      <div className="analysis-confirmation-actions">
        <button ref={keepRef} type="button" autoFocus disabled={busy} onClick={close}>{t("recovery.keepAction")}</button>
        <button type="button" disabled={busy || saving} onClick={async () => {
          returnToLanding.current = true;
          await discard();
          close();
        }}>{t("recovery.discardAction")}</button>
      </div>
    </dialog>}
  </section>;
}
