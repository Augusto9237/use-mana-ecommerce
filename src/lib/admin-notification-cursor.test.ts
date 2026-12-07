import assert from "node:assert/strict";
import test from "node:test";

import {
  decodeNotificationCursor,
  encodeNotificationCursor,
} from "./admin-notification-cursor";

test("notification cursor preserves timestamp precision and id", () => {
  const cursor = {
    createdAt: "2026-12-06 12:34:56.123456",
    id: "c2682c11-9694-4d7f-9f4b-fcb14e0db142",
  };

  assert.deepEqual(
    decodeNotificationCursor(encodeNotificationCursor(cursor)),
    cursor,
  );
});

test("notification cursor rejects malformed values", () => {
  assert.equal(decodeNotificationCursor("not-a-cursor"), null);
  assert.equal(decodeNotificationCursor("e30"), null);
});
