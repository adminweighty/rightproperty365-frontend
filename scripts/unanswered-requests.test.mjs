import assert from "node:assert/strict";
import { test } from "node:test";
import { chaseState, heldBy, waitFrom, waitingText } from "../src/lib/unanswered-requests.ts";

test("waitFrom accepts only the offered waits", () => {
  assert.equal(waitFrom(null), 24);
  assert.equal(waitFrom("72"), 72);
  assert.equal(waitFrom("0"), 0);
  assert.equal(waitFrom("5"), 24);
  assert.equal(waitFrom("abc"), 24);
});

test("waitingText", () => {
  assert.equal(waitingText(0), "Less than an hour");
  assert.equal(waitingText(1), "1 hour");
  assert.equal(waitingText(24), "1 day");
  assert.equal(waitingText(76), "3 days 4 hours");
});

test("heldBy names the holder without contact details", () => {
  assert.match(heldBy({ recipient_type: "ORGANISATION", assignee_name: null }), /inbox/);
  assert.equal(heldBy({ recipient_type: "AGENT", assignee_name: "Tendai Ncube" }), "Tendai Ncube");
  assert.equal(heldBy({ recipient_type: "SELLER", assignee_name: null }), "The owner");
});

test("chaseState: escalated beats reminded", () => {
  assert.equal(chaseState({ reminded_at: null, escalated_at: null, organisation_id: "o" }).label, "No reminder yet");
  assert.equal(chaseState({ reminded_at: "2026-12-25T08:00:00Z", escalated_at: null, organisation_id: "o" }).tone, "warning");
  assert.equal(chaseState({ reminded_at: "x", escalated_at: "y", organisation_id: "o" }).label, "Escalated to the owners");
  assert.equal(chaseState({ reminded_at: "x", escalated_at: "y", organisation_id: null }).label, "Past the escalation time");
});
