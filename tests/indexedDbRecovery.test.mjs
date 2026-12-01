import assert from "node:assert/strict";
import { test } from "node:test";
import { createHarness } from "./helpers/componentHarness.mjs";

// Controlled IDB event boundary, not a browser database implementation. These
// tests establish transaction handling only; real browser durability needs QA.
function adapter() {
  const h = createHarness(), api = h.load("src/utils/indexedDbRecovery.ts");
  const opens = [], operations = [], transactions = [];
  let closed = 0, created = 0;
  const database = {
    objectStoreNames: { contains: () => false },
    createObjectStore(name) { assert.equal(name, api.RECOVERY_OBJECT_STORE); created++; },
    close() { closed++; },
    transaction(name, mode) {
      assert.equal(name, api.RECOVERY_OBJECT_STORE);
      const request = {};
      const transaction = { mode, request, aborted: false,
        abort() { this.aborted = true; this.onabort?.(); },
        objectStore() { return Object.fromEntries(["get", "put", "delete"].map(operation => [operation, (...args) => {
          operations.push([operation, ...args]); return request;
        }])); },
      };
      transactions.push(transaction); return transaction;
    },
  };
  const factory = { open(name, version) { assert.equal(name, api.RECOVERY_DATABASE); assert.equal(version, 1);
    const opening = { result: database, transaction: { abort() {} } }; opens.push(opening); return opening;
  } };
  return { api, store: api.createIndexedDbRecoveryStore(factory), opens, operations, transactions, database,
    get closed() { return closed; }, get created() { return created; },
    open() { opens.at(-1).onsuccess(); return transactions.at(-1); },
    complete(tx, result) { tx.request.result = result; tx.request.onsuccess(); tx.oncomplete(); },
  };
}

test("native adapter creates its store, uses one fixed slot and resolves only after transaction commit", async () => {
  const s = adapter();
  const loaded = s.store.load(); s.opens[0].onupgradeneeded(); assert.equal(s.created, 1);
  s.complete(s.open(), undefined); assert.equal(await loaded, null);
  let resolved = false;
  const record = { storageVersion: 1, savedAt: "2026-12-01T10:00:00Z", session: {} };
  const saved = s.store.save(record).then(() => { resolved = true; });
  const tx = s.open(); assert.equal(tx.mode, "readwrite");
  tx.request.result = s.api.RECOVERY_KEY; tx.request.onsuccess();
  await Promise.resolve(); assert.equal(resolved, false);
  tx.oncomplete(); await saved; assert(resolved);
  const reloaded = s.store.load(); s.complete(s.open(), record); assert.equal(await reloaded, record);
  const cleared = s.store.clear(); s.complete(s.open(), undefined); await cleared;
  assert.deepEqual(s.operations, [["get", s.api.RECOVERY_KEY], ["put", record, s.api.RECOVERY_KEY],
    ["get", s.api.RECOVERY_KEY], ["delete", s.api.RECOVERY_KEY]]);
  assert.equal(s.closed, 4);
});

for (const event of ["onerror", "onblocked"]) test(`open ${event} rejects and a late successful connection is closed`, async () => {
  const s = adapter(), pending = s.store.load(), rejected = assert.rejects(pending, /unavailable/);
  s.opens[0][event](); await rejected;
  s.opens[0].onsuccess(); assert.equal(s.closed, 1); assert.equal(s.transactions.length, 0);
});

for (const failure of ["request", "transaction", "abort", "versionchange", "close"])
  test(`native ${failure} failure rejects, aborts where possible and closes the connection`, async () => {
    const s = adapter(), pending = s.store.save({}), rejected = assert.rejects(pending, /unavailable/), tx = s.open();
    if (failure === "request") tx.request.onerror();
    if (failure === "transaction") tx.onerror();
    if (failure === "abort") tx.onabort();
    if (failure === "versionchange") s.database.onversionchange();
    if (failure === "close") s.database.onclose();
    await rejected; assert.equal(s.closed, 1); assert(tx.aborted);
    tx.oncomplete(); assert.equal(s.closed, 1);
  });

test("synchronous open/transaction/request exceptions reject rather than escape", async () => {
  const s = adapter();
  const denied = s.api.createIndexedDbRecoveryStore({ open() { throw Error("denied"); } });
  await assert.rejects(denied.load(), /unavailable/);
  s.database.transaction = () => { throw Error("transaction"); };
  const failedTx = s.store.load(), txRejection = assert.rejects(failedTx, /unavailable/);
  s.opens.at(-1).onsuccess(); await txRejection;
  const r = adapter(); r.database.transaction = () => ({ abort() {}, objectStore() { throw Error("request"); } });
  const failedRequest = r.store.clear(), requestRejection = assert.rejects(failedRequest, /unavailable/);
  r.opens[0].onsuccess(); await requestRejection;
});
