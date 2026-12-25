// Checks account deletion requests' logic (API 0.73.0). Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { deletionActions, deletionSteps, isOpenDeletion, normaliseDeletionReference } from "../src/lib/deletion-requests.ts";

test("a reference survives case, spaces and missing dashes", () => {
  assert.equal(normaliseDeletionReference(" del-7k2m-9qxa-41tb-hw6r "), "DEL-7K2M-9QXA-41TB-HW6R");
  assert.equal(normaliseDeletionReference("DEL7K2M9QXA41TBHW6R"), "DEL-7K2M-9QXA-41TB-HW6R");
  assert.equal(normaliseDeletionReference("DEL-7K2M-9QXA-41TB"), undefined);
  assert.equal(normaliseDeletionReference("DEL-7K2M-9QXA-41TB-HW6I"), undefined);
  assert.equal(normaliseDeletionReference("REQ-7K2M-9QXA-41TB-HW6R"), undefined);
  assert.equal(normaliseDeletionReference(""), undefined);
});

test("the steps mark where the request is", () => {
  assert.deepEqual(
    deletionSteps("VERIFYING").map((step) => step.state),
    ["done", "current", "todo", "todo"],
  );
  assert.deepEqual(
    deletionSteps("COMPLETED").map((step) => step.state),
    ["done", "done", "done", "done"],
  );
  assert.deepEqual(deletionSteps("REJECTED"), []);
  assert.deepEqual(deletionSteps("WITHDRAWN"), []);
});

test("open requests and the administrator's next actions", () => {
  assert.equal(isOpenDeletion("PROCESSING"), true);
  assert.equal(isOpenDeletion("COMPLETED"), false);
  assert.deepEqual(deletionActions("REQUESTED"), ["verify", "reject"]);
  assert.deepEqual(deletionActions("VERIFYING"), ["approve", "reject"]);
  assert.deepEqual(deletionActions("PROCESSING"), ["approve", "reject"]);
  assert.deepEqual(deletionActions("REJECTED"), []);
});
