import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MatchMarkSession } from "../types/session";
import { browserRecoveryStore, orderRecoveryStore, RECOVERY_STORAGE_VERSION, validateRecoveryRecord,
  type RecoveryRecord, type RecoveryStore } from "../utils/indexedDbRecovery";

export type AutosaveStatus =
  | { state: "checking" | "ready" | "saving" | "unavailable" | "paused" }
  | { state: "saved"; savedAt: string };

type Bootstrap =
  | { state: "checking" | "resolved" | "unavailable" }
  | { state: "available"; record: RecoveryRecord }
  | { state: "invalid" }
  | { state: "discarding" };

export function useSessionRecovery(snapshot: MatchMarkSession | null,
  stageSession: (session: MatchMarkSession) => void, storage: RecoveryStore | null = browserRecoveryStore) {
  const store = useMemo(() => storage && orderRecoveryStore(storage), [storage]);
  const [bootstrap, setBootstrap] = useState<Bootstrap>(() => ({ state: store ? "checking" : "unavailable" }));
  const [autosave, setAutosave] = useState<AutosaveStatus>(() => ({ state: store ? "checking" : "unavailable" }));
  const [lastSaved, setLastSaved] = useState<RecoveryRecord | null>(null);
  const [permission, setPermission] = useState(0);
  const authorized = useRef(false);
  const lifecycle = useRef({ generation: 0 });
  const revision = useRef(0);
  const failed = useRef(false);
  const discarding = useRef(false);
  const persisted = useRef<RecoveryRecord | null>(null);
  const discardedSnapshot = useRef<MatchMarkSession | null | undefined>(undefined);
  const suspended = useRef(false);
  const discovery = useRef<Promise<void>>(Promise.resolve());
  const discoveryState = useRef<Bootstrap["state"]>(store ? "checking" : "unavailable");
  const scheduledSnapshot = useRef<MatchMarkSession | null>(null);
  const savedSnapshot = useRef<MatchMarkSession | null>(null);
  const pendingWrite = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const live = lifecycle.current;
    const generation = ++live.generation;
    if (store) {
      discovery.current = store.load().then(value => {
        if (live.generation !== generation) return;
        if (value === null) {
          discoveryState.current = "resolved";
          setBootstrap({ state: "resolved" });
          setAutosave({ state: "ready" });
        } else {
          const record = validateRecoveryRecord(value);
          discoveryState.current = record ? "available" : "invalid";
          persisted.current = record;
          setLastSaved(record);
          setBootstrap(record ? { state: "available", record } : { state: "invalid" });
          setAutosave({ state: "paused" });
        }
      }).catch(() => {
        if (live.generation !== generation) return;
        failed.current = true;
        discoveryState.current = "unavailable";
        setBootstrap({ state: "unavailable" });
        setAutosave({ state: "unavailable" });
      });
    }
    return () => { live.generation++; };
  }, [store]);

  const scheduleSave = useCallback((value: MatchMarkSession | null) => {
    if (!store || !authorized.current || suspended.current || discoveryState.current === "checking" || discoveryState.current === "invalid"
      || discarding.current || !value || failed.current || scheduledSnapshot.current === value) return;
    const currentRevision = ++revision.current;
    const generation = lifecycle.current.generation;
    const record = validateRecoveryRecord({ storageVersion: RECOVERY_STORAGE_VERSION,
      savedAt: new Date().toISOString(), session: value });
    if (!record) return;
    scheduledSnapshot.current = value;
    void Promise.resolve().then(() => {
      if (lifecycle.current.generation === generation && revision.current === currentRevision
        && authorized.current && !discarding.current && !failed.current) setAutosave({ state: "saving" });
    });
    pendingWrite.current = store.save(record).then(() => {
      if (lifecycle.current.generation !== generation || discarding.current || !authorized.current) return;
      // Even if a newer revision is pending, this is the last actual tx commit.
      persisted.current = record;
      savedSnapshot.current = value;
      setLastSaved(record);
      if (revision.current === currentRevision && !failed.current) {
        setAutosave({ state: "saved", savedAt: record.savedAt });
      }
    }).catch(() => {
      if (lifecycle.current.generation !== generation) return;
      failed.current = true;
      setAutosave({ state: "unavailable" });
    });
  }, [store]);

  useEffect(() => {
    // Rendering the landing never grants permission. Only a committed runtime
    // may replace a valid slot; invalid data requires explicit discard first.
    if (!suspended.current && discardedSnapshot.current !== undefined && snapshot !== discardedSnapshot.current) authorized.current = true;
    scheduleSave(snapshot);
  }, [scheduleSave, bootstrap.state, snapshot, permission]);

  async function settleForExit(): Promise<boolean> {
    const generation = lifecycle.current.generation;
    await discovery.current;
    if (lifecycle.current.generation !== generation) return false;
    // Also covers a confirm before the passive autosave effect has scheduled
    // the latest committed snapshot. Both callers use the same ordered save.
    scheduleSave(snapshot);
    await pendingWrite.current;
    return lifecycle.current.generation === generation && snapshot !== null
      && savedSnapshot.current === snapshot && !failed.current && discoveryState.current !== "invalid";
  }

  function suspend() {
    suspended.current = true;
    authorized.current = false;
  }

  function commit() {
    suspended.current = false;
    authorized.current = true;
    scheduledSnapshot.current = null;
    discardedSnapshot.current = undefined;
    setPermission(value => value + 1);
  }

  function recover() {
    if (!persisted.current || discarding.current || autosave.state === "saving") return;
    // Stage only. This deliberately does not open the autosave gate.
    stageSession(persisted.current.session);
  }

  async function discard() {
    if (!store || discarding.current || (!persisted.current && bootstrap.state !== "invalid")) return;
    discarding.current = true;
    authorized.current = false;
    discardedSnapshot.current = snapshot;
    revision.current++;
    const generation = lifecycle.current.generation;
    setBootstrap({ state: "discarding" });
    try {
      await store.clear();
      if (lifecycle.current.generation !== generation) return;
      persisted.current = null;
      setLastSaved(null);
      discoveryState.current = "resolved";
      scheduledSnapshot.current = null;
      savedSnapshot.current = null;
      setBootstrap({ state: "resolved" });
      setAutosave({ state: failed.current ? "unavailable" : "ready" });
    } catch {
      if (lifecycle.current.generation !== generation) return;
      failed.current = true;
      setBootstrap({ state: "unavailable" });
      setAutosave({ state: "unavailable" });
    } finally { discarding.current = false; }
  }

  return { bootstrap, autosave, lastSaved, recover, discard, commit, settleForExit, suspend };
}
