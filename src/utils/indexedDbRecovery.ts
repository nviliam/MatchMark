import type { MatchMarkSession } from "../types/session";
import { validateSession } from "./sessionImport";

export const RECOVERY_STORAGE_VERSION = 1;
export const RECOVERY_DATABASE = "MatchMark";
export const RECOVERY_OBJECT_STORE = "recovery";
export const RECOVERY_KEY = "current-session";

export type RecoveryRecord = {
  storageVersion: typeof RECOVERY_STORAGE_VERSION;
  savedAt: string;
  session: MatchMarkSession;
};

export interface RecoveryStore {
  load(): Promise<unknown | null>;
  save(record: RecoveryRecord): Promise<void>;
  clear(): Promise<void>;
}

export function validateRecoveryRecord(value: unknown): RecoveryRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record.storageVersion !== RECOVERY_STORAGE_VERSION || typeof record.savedAt !== "string"
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(record.savedAt)
    || !Number.isFinite(Date.parse(record.savedAt))) return null;
  const result = validateSession(record.session);
  return result.valid ? { storageVersion: RECOVERY_STORAGE_VERSION, savedAt: record.savedAt, session: result.session } : null;
}

// Every operation, including clear, shares one queue. A rejected operation is
// reported to its caller without poisoning the queue for subsequent operations.
const orderedStores = new WeakMap<RecoveryStore, RecoveryStore>();
export function orderRecoveryStore(store: RecoveryStore): RecoveryStore {
  const existing = orderedStores.get(store);
  if (existing) return existing;
  let tail: Promise<unknown> = Promise.resolve();
  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = tail.then(operation);
    tail = result.catch(() => undefined);
    return result;
  }
  const ordered: RecoveryStore = {
    load: () => enqueue(() => store.load()),
    save: record => enqueue(() => store.save(record)),
    clear: () => enqueue(() => store.clear()),
  };
  orderedStores.set(store, ordered);
  orderedStores.set(ordered, ordered);
  return ordered;
}

// Open per operation and close on completion/versionchange: no long-lived
// connection can hold a future database upgrade open. Success means tx commit,
// not merely request success. Late opens after a blocked/error result are closed.
export function createIndexedDbRecoveryStore(factory: IDBFactory): RecoveryStore {
  function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest, empty: T): Promise<T> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let database: IDBDatabase | undefined;
      let transaction: IDBTransaction | undefined;
      const fail = () => {
        if (settled) return;
        settled = true;
        try { transaction?.abort(); } catch { /* It may already have completed. */ }
        database?.close();
        reject(new Error("Local recovery storage is unavailable."));
      };
      try {
        const opening = factory.open(RECOVERY_DATABASE, 1);
        opening.onerror = fail;
        opening.onblocked = fail;
        opening.onupgradeneeded = () => {
          if (settled) { opening.transaction?.abort(); return; }
          try {
            if (!opening.result.objectStoreNames.contains(RECOVERY_OBJECT_STORE)) {
              opening.result.createObjectStore(RECOVERY_OBJECT_STORE);
            }
          } catch { opening.transaction?.abort(); fail(); }
        };
        opening.onsuccess = () => {
          database = opening.result;
          if (settled) { database.close(); return; }
          database.onversionchange = fail;
          database.onclose = fail;
          try {
            transaction = database.transaction(RECOVERY_OBJECT_STORE, mode);
            transaction.onerror = fail;
            transaction.onabort = fail;
            let result = empty;
            transaction.oncomplete = () => {
              if (settled) return;
              settled = true;
              database?.close();
              resolve(result);
            };
            const request = operation(transaction.objectStore(RECOVERY_OBJECT_STORE));
            request.onerror = fail;
            request.onsuccess = () => { result = (request.result ?? empty) as T; };
          } catch { fail(); }
        };
      } catch { fail(); }
    });
  }
  return {
    load: () => transact<unknown | null>("readonly", store => store.get(RECOVERY_KEY), null),
    save: async record => { await transact("readwrite", store => store.put(record, RECOVERY_KEY), undefined); },
    clear: async () => { await transact("readwrite", store => store.delete(RECOVERY_KEY), undefined); },
  };
}

function browserStore(): RecoveryStore | null {
  try {
    return typeof indexedDB === "undefined" ? null : orderRecoveryStore(createIndexedDbRecoveryStore(indexedDB));
  } catch { return null; }
}

// A shared queue also preserves ordering across React StrictMode effect replay.
export const browserRecoveryStore = browserStore();
