import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRecoveryTimestamp } from "../src/utils/recoveryTimestamp.ts";

test("recovery timestamp displays local YYYY.MM.DD. HH:mm without seconds and leaves ISO data intact", () => {
  for (const [date, expected] of [
    [new Date(2026, 11, 12, 15, 29, 37), "2026.12.12. 15:29"],
    [new Date(2026, 0, 2, 0, 4, 59), "2026.01.02. 00:04"],
  ]) {
    const iso = date.toISOString();
    assert.equal(formatRecoveryTimestamp(iso), expected);
    assert.equal(iso, date.toISOString());
  }
});
