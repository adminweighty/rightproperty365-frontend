// Checks the pure logic of SearchableMultiSelect. Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canAdd, cleanSelection, selectionCount, selectionProblem, toggleValue } from "../src/lib/multi-select.ts";

test("a selection has no repeats and no empty values, in the order chosen", () => {
  assert.deepEqual(cleanSelection(["b", "", "a", "b"]), ["b", "a"]);
});

test("ticking adds a value and unticking removes it", () => {
  assert.deepEqual(toggleValue([], "plumbing"), ["plumbing"]);
  assert.deepEqual(toggleValue(["plumbing", "geysers"], "plumbing"), ["geysers"]);
  assert.deepEqual(toggleValue(["plumbing"], ""), ["plumbing"]);
});

test("nothing more can be ticked at the limit, but anything can be unticked", () => {
  assert.equal(canAdd(["a"], 2), true);
  assert.equal(canAdd(["a", "b"], 2), false);
  assert.equal(canAdd(["a", "b", "c"]), true);
  assert.deepEqual(toggleValue(["a", "b"], "c", 2), ["a", "b"]);
  assert.deepEqual(toggleValue(["a", "b"], "a", 2), ["b"]);
});

test("a selection is checked against the least, the most and what is offered", () => {
  const known = ["plumbing", "geysers", "roofing"];
  const limits = { min: 1, max: 2 };
  assert.equal(selectionProblem([], known, limits, "service"), "Choose at least one service.");
  assert.equal(selectionProblem(["plumbing"], known, limits, "service"), null);
  assert.equal(selectionProblem(["plumbing", "geysers"], known, limits, "service"), null);
  assert.match(selectionProblem(["plumbing", "geysers", "roofing"], known, limits, "service"), /at most 2 services/);
  assert.match(selectionProblem(["plumbing", "thatching"], known, limits, "service"), /no longer offered/);
  assert.match(selectionProblem(["a", "b"], known, { max: 5 }, "service"), /2 services you chose are no longer offered/);
  assert.equal(selectionProblem([], known), null);
  assert.equal(selectionProblem([], known, { min: 2 }, "service"), "Choose at least 2 services.");
});

test("the count names the limit when there is one", () => {
  assert.equal(selectionCount(["a", "b", "b"], 20), "2 of 20 chosen");
  assert.equal(selectionCount([]), "0 chosen");
});
