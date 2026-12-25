import assert from "node:assert/strict";
import { test } from "node:test";
import { ageText, deliveryRows, healthVerdict, readNotificationHealth } from "../src/lib/notification-health.ts";

const answer = {
  push: { enabled: true, provider: "fcm" },
  deliveries: { PUSH: { DEAD: 2, PENDING: 1, PROVIDER_ACCEPTED: 40 }, EMAIL: { PROVIDER_ACCEPTED: 9 } },
  dead_letter_backlog: 2,
  oldest_unattempted_at: "2026-12-25T08:00:00Z",
  oldest_unattempted_age_seconds: 30,
  notifications_last_24h: 12,
  unread_total: 7,
  generated_at: "2026-12-25T08:00:30Z",
};

test("readNotificationHealth reads the answer and tolerates missing parts", () => {
  const health = readNotificationHealth(answer);
  assert.equal(health.push.provider, "fcm");
  assert.equal(health.deliveries.PUSH.DEAD, 2);
  assert.equal(health.deadLetterBacklog, 2);
  const empty = readNotificationHealth(null);
  assert.deepEqual(empty.deliveries, {});
  assert.equal(empty.push.enabled, false);
  assert.equal(empty.oldestUnattemptedAgeSeconds, null);
});

test("deliveryRows: channels by name, statuses in pipeline order, problems marked", () => {
  const rows = deliveryRows(readNotificationHealth(answer));
  assert.deepEqual(rows.map((row) => `${row.channel}.${row.status}`), ["EMAIL.PROVIDER_ACCEPTED", "PUSH.PENDING", "PUSH.PROVIDER_ACCEPTED", "PUSH.DEAD"]);
  assert.equal(rows[3].problem, true);
  assert.equal(rows[3].statusLabel, "Given up");
  assert.equal(rows[0].channelLabel, "Email");
});

test("healthVerdict: stuck beats given up beats fine", () => {
  assert.equal(healthVerdict(readNotificationHealth({ ...answer, oldest_unattempted_age_seconds: 3600 })).tone, "danger");
  assert.match(healthVerdict(readNotificationHealth(answer)).title, /^2 notifications were given up on/);
  assert.equal(healthVerdict(readNotificationHealth({ ...answer, dead_letter_backlog: 0 })).tone, "success");
});

test("ageText", () => {
  assert.equal(ageText(1), "1 second");
  assert.equal(ageText(125), "2 minutes");
  assert.equal(ageText(7200), "2 hours");
  assert.equal(ageText(86400 * 3), "3 days");
});
