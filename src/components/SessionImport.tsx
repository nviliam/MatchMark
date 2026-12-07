import { useTranslation } from "../i18n/useTranslation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { MatchMarkSession } from "../types/session";
import { readSessionFile, type SessionImportErrorCode } from "../utils/sessionImport";

type Props = { onImport: (session: MatchMarkSession) => void; disabled?: boolean };

export default function SessionImport({ onImport, disabled = false }: Props) {
  const { t } = useTranslation();
  const [error, setError] = useState<SessionImportErrorCode | "">("");
  const [reading, setReading] = useState(false);
  const request = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const pickerOpen = useRef(false);
  const returnFocus = useRef(false);
  useEffect(() => () => { request.current++; }, []);
  useEffect(() => {
    if (!reading && (error || returnFocus.current)) {
      returnFocus.current = false;
      launcherRef.current?.focus();
    }
  }, [reading, error]);
  useEffect(() => {
    const input = inputRef.current;
    const cancelPicker = () => { pickerOpen.current = false; };
    input?.addEventListener("cancel", cancelPicker);
    return () => input?.removeEventListener("cancel", cancelPicker);
  }, []);

  function openPicker() {
    if (disabled || reading || pickerOpen.current) return;
    pickerOpen.current = true;
    inputRef.current?.click();
  }

  function cancel() {
    request.current++;
    pickerOpen.current = false;
    returnFocus.current = true;
    setReading(false);
    setError("");
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    pickerOpen.current = false;
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || disabled) return;
    const current = ++request.current;
    setReading(true);
    setError("");
    const result = await readSessionFile(file);
    if (request.current !== current) return;
    setReading(false);
    if (result.valid) onImport(result.session);
    else setError(result.error.code);
  }

  return <div className="session-import">
    <button ref={launcherRef} type="button" disabled={disabled || reading} onClick={openPicker}>{t(error ? "import.chooseAnother" : "session.import")}</button>
    <input ref={inputRef} type="file" accept=".json,application/json" aria-label={t("import.input")} hidden onChange={selectFile} />
    {reading && <p role="status">{t("import.reading")}</p>}
    {error && <p className="error-message" role="alert">{t("import.loadError")}</p>}
    {(reading || error) && <button type="button" onClick={cancel}>{t("common.cancel")}</button>}
  </div>;
}
