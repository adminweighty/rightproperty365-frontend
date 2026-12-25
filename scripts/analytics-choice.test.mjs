// The visitor's analytics choice (API 0.80.0, FR-003 / FR-036). Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accountChoice,
  choiceInForce,
  choiceSummary,
  choiceToStore,
  mayCount,
  noticeDue,
  parseChoice,
} from "../src/lib/analytics-choice.ts";

test("only the two words are a choice", () => {
  assert.equal(parseChoice("ALLOWED"), "ALLOWED");
  assert.equal(parseChoice("REFUSED"), "REFUSED");
  for (const raw of [null, undefined, "", "allowed", "MAYBE", 1, {}]) assert.equal(parseChoice(raw), null);
  assert.equal(accountChoice({ choice: "REFUSED", updated_at: "2026-12-25T09:00:00Z" }), "REFUSED");
  assert.equal(accountChoice({ choice: null, updated_at: null }), null);
  assert.equal(accountChoice(undefined), null);
});

test("the account's choice wins over this browser's", () => {
  assert.equal(choiceInForce("REFUSED", "ALLOWED"), "REFUSED");
  assert.equal(choiceInForce("ALLOWED", "REFUSED"), "ALLOWED");
  assert.equal(choiceInForce(null, "REFUSED"), "REFUSED");
  assert.equal(choiceInForce(null, null), null);
});

test("a visit is counted unless the browser or the visitor says no", () => {
  assert.equal(mayCount(true, null), true);
  assert.equal(mayCount(true, "ALLOWED"), true);
  assert.equal(mayCount(true, "REFUSED"), false);
  // Do Not Track and Global Privacy Control win over ALLOWED.
  assert.equal(mayCount(false, "ALLOWED"), false);
  assert.equal(mayCount(false, null), false);
});

test("the notice shows once, to people who would be counted", () => {
  assert.equal(noticeDue(true, null, false), true);
  assert.equal(noticeDue(true, "ALLOWED", false), false);
  assert.equal(noticeDue(true, "REFUSED", false), false);
  assert.equal(noticeDue(false, null, false), false);
  assert.equal(noticeDue(true, null, true), false);
});

test("a choice made signed out is stored on the account at sign-in", () => {
  assert.equal(choiceToStore(null, "REFUSED"), "REFUSED");
  assert.equal(choiceToStore(null, null), null);
  assert.equal(choiceToStore("ALLOWED", "REFUSED"), null);
});

test("the settings page says what happens now", () => {
  assert.match(choiceSummary(false, "ALLOWED"), /not counted/);
  assert.equal(choiceSummary(true, "REFUSED"), "Your visits are not counted.");
  assert.match(choiceSummary(true, null), /are counted/);
});
