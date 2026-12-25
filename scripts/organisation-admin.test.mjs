// Checks the administrators' organisation screens' logic (API 0.72.0). Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { organisationQuery, suspensionEffect, suspensionReasonProblem } from "../src/lib/organisation-admin.ts";

test("the list query leaves empty filters out and always sends the page", () => {
  assert.equal(organisationQuery({ q: "", status: undefined }), "?page=1&page_size=20");
  assert.equal(
    organisationQuery({ q: "harare homes", status: "SUSPENDED", market: "ZW", page: 3 }),
    "?q=harare+homes&status=SUSPENDED&market=ZW&page=3&page_size=20",
  );
});

test("the suspension effect counts in plain words", () => {
  assert.match(suspensionEffect({ live_listings: 1, public_profiles: 1 }), /^1 listing and 1 directory profile leave/);
  assert.match(suspensionEffect({ live_listings: 12, public_profiles: 0 }), /^12 listings and 0 directory profiles leave/);
});

test("a suspension needs a real reason", () => {
  assert.equal(suspensionReasonProblem("  "), "Write the reason for the suspension.");
  assert.equal(suspensionReasonProblem("no"), "Use at least 3 characters.");
  assert.equal(suspensionReasonProblem("Fake listings"), undefined);
  assert.equal(suspensionReasonProblem("x".repeat(1001)), "Use 1000 characters or fewer.");
});
