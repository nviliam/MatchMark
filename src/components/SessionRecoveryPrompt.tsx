import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef, useState } from "react";
import { localeFor } from "../i18n/translations";
import type { useSessionRecovery } from "../hooks/useSessionRecovery";

type Props = Pick<ReturnType<typeof useSessionRecovery>, "bootstrap" | "recover" | "discard">;

export default function SessionRecoveryPrompt({ bootstrap, recover, discard }: Props) {
  const { t, language } = useTranslation();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const safeButtonRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const visible = bootstrap.state === "available" || bootstrap.state === "invalid" || bootstrap.state === "discarding";
  useEffect(() => {
    if (!visible) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [visible]);
  useEffect(() => {
    if (bootstrap.state === "discarding") headingRef.current?.focus();
    else safeButtonRef.current?.focus();
  }, [visible, confirmDiscard, bootstrap.state]);

  if (!visible) return <p role="status">{t("recovery.checking")}</p>;
  const record = bootstrap.state === "available" ? bootstrap.record : null;
  const busy = bootstrap.state === "discarding";
  return <dialog ref={dialogRef} className="session-import-confirmation" aria-modal="true"
    aria-labelledby="session-recovery-title" aria-describedby="session-recovery-description"
    onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); }}>
    <h3 ref={headingRef} tabIndex={-1} id="session-recovery-title">
      {busy ? t("recovery.discarding") : record ? t("recovery.found") : t("recovery.invalidTitle")}
    </h3>
    <p id="session-recovery-description">
      {busy ? t("recovery.wait")
        : confirmDiscard ? t("recovery.confirm")
        : record ? t("recovery.description")
        : t("recovery.invalidDescription")}
    </p>
    {record && !confirmDiscard && <p>{t("recovery.savedAt", { time: new Date(record.savedAt).toLocaleString(localeFor(language)) })}<br />
      {record.session.video.fileName}<br />
      {t("recovery.counts", { events: record.session.events.length, players: record.session.players.length })}
    </p>}
    <div className="session-import-confirmation-actions">
      {!busy && (confirmDiscard ? <>
        <button ref={safeButtonRef} type="button" autoFocus onClick={() => setConfirmDiscard(false)}>{t("recovery.keep")}</button>
        <button type="button" onClick={() => { void discard(); }}>{t("recovery.discardFresh")}</button>
      </> : <>
        {record && <button ref={safeButtonRef} className="button-primary" type="button" autoFocus onClick={recover}>{t("recovery.recover")}</button>}
        <button ref={record ? undefined : safeButtonRef} type="button" onClick={() => setConfirmDiscard(true)}>
          {record ? t("recovery.startFresh") : t("recovery.discard")}
        </button>
      </>)}
    </div>
  </dialog>;
}
