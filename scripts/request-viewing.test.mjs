import assert from "node:assert/strict";
import { test } from "node:test";
import { proposalError, viewingBlockedText, viewingStatusText } from "../src/lib/request-viewing.ts";

test("a guest request and a closed request say why no time can be proposed", () => {
  assert.equal(viewingBlockedText(true, null), "");
  assert.match(viewingBlockedText(false, "CUSTOMER_HAS_NO_ACCOUNT"), /without an account/);
  assert.match(viewingBlockedText(false, "REQUEST_CLOSED"), /closed/);
  assert.equal(viewingBlockedText(false, "REQUEST_HAS_APPOINTMENT"), "");
});

test("the appointment line says whose move it is", () => {
  assert.match(viewingStatusText({ status: "RESCHEDULE_REQUESTED", proposed_by: "PROFESSIONAL" }), /Waiting for the customer/);
  assert.match(viewingStatusText({ status: "RESCHEDULE_REQUESTED", proposed_by: "CUSTOMER" }), /customer proposed/);
  assert.match(viewingStatusText({ status: "CONFIRMED", proposed_by: null }), /confirmed/);
  assert.match(viewingStatusText({ status: "CANCELLED", proposed_by: null }), /cancelled/);
  assert.equal(viewingStatusText({ status: "SOMETHING_NEW", proposed_by: null }), "");
});

test("the proposal must be a time that is still ahead", () => {
  const now = Date.parse("2026-12-25T10:00:00Z");
  assert.equal(proposalError("", null, now), "Choose a date and time.");
  assert.equal(proposalError("nonsense", null, now), "That is not a date and time.");
  assert.equal(proposalError("2026-12-25T09:00", "2026-12-25T07:00:00.000Z", now), "Choose a time that is still ahead.");
  assert.equal(proposalError("2026-12-27T09:00", "2026-12-27T07:00:00.000Z", now), "");
});
