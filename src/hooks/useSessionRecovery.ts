import { useEffect, useMemo, useRef, useState } from "react";
import type { MatchMarkSession } from "../types/session";
import { browserRecoveryStore, orderRecoveryStore, RECOVERY_STORAGE_VERSION, validateRecoveryRecord,
  type RecoveryRecord, type RecoveryStore } from "../utils/indexedDbRecovery";

export type AutosaveStatus =
  | { state: "checking" | "ready" | "saving" | "unavailable" }
  | { state: "saved"; savedAt: string };

type Bootstrap =
  | { state: "checking" | "resolved" | "unavailable" }
  | { state: "available"; record: RecoveryRecord }
  | { state: "invalid" }
  | { state: "discarding" };

export function useSessionRecovery(snapshot: MatchMarkSession | null,
  applySession: (session: MatchMarkSession) => void, storage: RecoveryStore | null = browserRecoveryStore) {
  const store = useMemo(() => storage && orderRecoveryStore(storage), [storage]);
  const [bootstrap, setBootstrap] = useState<Bootstrap>(() => ({ state: store ? "checking" : "unavailable" }));
  const [autosave, setAutosave] = useState<AutosaveStatus>(() => ({ state: store ? "checking" : "unavailable" }));
  const lifecycle = useRef({ generation: 0 });
  const revision = useRef(0);
  const failed = useRef(false);
  const discarding = useRef(false);

  useEffect(() => {
    const live = lifecycle.current;
    const generation = ++live.generation;
    if (store) {
      void store.load().then(value => {
        if (live.generation !== generation) return;
        if (value === null) {
          setBootstrap({ state: "resolved" });
          setAutosave({ state: "ready" });
        } else {
          const record = validateRecoveryRecord(value);
          setBootstrap(record ? { state: "available", record } : { state: "invalid" });
        }
      }).catch(() => {
        if (live.generation !== generation) return;
        failed.current = true;
        setBootstrap({ state: "unavailable" });
        setAutosave({ state: "unavailable" });
      });
    }
    return () => { live.generation++; };
  }, [store]);

  useEffect(() => {
    if (!store || bootstrap.state !== "resolved" || !snapshot || failed.current) return;
    const currentRevision = ++revision.current;
    const generation = lifecycle.current.generation;
    const savedAt = new Date().toISOString();
    setAutosave({ state: "saving" });
    void store.save({ storageVersion: RECOVERY_STORAGE_VERSION, savedAt, session: snapshot }).then(() => {
      if (lifecycle.current.generation === generation && revision.current === currentRevision && !failed.current) {
        setAutosave({ state: "saved", savedAt });
      }
    }).catch(() => {
      if (lifecycle.current.generation !== generation) return;
      failed.current = true;
      setAutosave({ state: "unavailable" });
    });
  }, [store, bootstrap.state, snapshot]);

  function recover() {
    if (bootstrap.state !== "available" || discarding.current) return;
    // Same synchronous application path as confirmed JSON import. React batches
    // restored domain/video data with opening the gate, so no default state saves.
    applySession(bootstrap.record.session);
    setBootstrap({ state: "resolved" });
  }

  async function discard() {
    if (!store || discarding.current || (bootstrap.state !== "available" && bootstrap.state !== "invalid")) return;
    discarding.current = true;
    const generation = lifecycle.current.generation;
    setBootstrap({ state: "discarding" });
    try {
      await store.clear();
      if (lifecycle.current.generation !== generation) return;
      setBootstrap({ state: "resolved" });
      setAutosave({ state: "ready" });
    } catch {
      if (lifecycle.current.generation !== generation) return;
      // Controlled resolution: continue using the app, but never overwrite an
      // uncleared record after a storage failure.
      failed.current = true;
      setBootstrap({ state: "unavailable" });
      setAutosave({ state: "unavailable" });
    } finally { discarding.current = false; }
  }

  return { bootstrap, autosave, recover, discard,
    blocked: bootstrap.state !== "resolved" && bootstrap.state !== "unavailable" };
}
