import { useEffect, useRef, useState } from "react";
import type { useSessionRecovery } from "../hooks/useSessionRecovery";

type Props = Pick<ReturnType<typeof useSessionRecovery>, "bootstrap" | "recover" | "discard">;

export default function SessionRecoveryPrompt({ bootstrap, recover, discard }: Props) {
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

  if (!visible) return <p role="status">Checking for saved session...</p>;
  const record = bootstrap.state === "available" ? bootstrap.record : null;
  const busy = bootstrap.state === "discarding";
  return <dialog ref={dialogRef} className="session-import-confirmation" aria-modal="true"
    aria-labelledby="session-recovery-title" aria-describedby="session-recovery-description"
    onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); }}>
    <h3 ref={headingRef} tabIndex={-1} id="session-recovery-title">
      {busy ? "Discarding recovery..." : record ? "Previous session found" : "Saved session could not be restored."}
    </h3>
    <p id="session-recovery-description">
      {busy ? "Please wait while the local recovery copy is removed."
        : confirmDiscard ? "Discard the saved recovery copy and start a new session? This cannot be undone."
        : record ? "MatchMark found an automatically saved analysis. Recover it, then reattach the original video."
        : "The local recovery data is invalid or from an unsupported version. Discard it to continue."}
    </p>
    {record && !confirmDiscard && <p>
      Saved {new Date(record.savedAt).toLocaleString()}<br />
      {record.session.video.fileName}<br />
      {record.session.events.length} saved events · {record.session.players.length} players
    </p>}
    <div className="session-import-confirmation-actions">
      {!busy && (confirmDiscard ? <>
        <button ref={safeButtonRef} type="button" autoFocus onClick={() => setConfirmDiscard(false)}>Keep recovery</button>
        <button type="button" onClick={() => { void discard(); }}>Discard and start fresh</button>
      </> : <>
        {record && <button ref={safeButtonRef} className="button-primary" type="button" autoFocus onClick={recover}>Recover session</button>}
        <button ref={record ? undefined : safeButtonRef} type="button" onClick={() => setConfirmDiscard(true)}>
          {record ? "Start fresh" : "Discard recovery"}
        </button>
      </>)}
    </div>
  </dialog>;
}
