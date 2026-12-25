import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStatusFilter, statusFilterSearch } from "../src/lib/request-filters.ts";

const params = (text) => new URLSearchParams(text);

test("the customer's list can be filtered to requests that were sent on (FR-064)", () => {
  assert.deepEqual(parseStatusFilter(params("status=SENT")), { status: "SENT", page: 1 });
  assert.deepEqual(parseStatusFilter(params("status=RECEIVED&page=2")), { status: "RECEIVED", page: 2 });
  assert.deepEqual(parseStatusFilter(params("status=NEW_ENQUIRY")), { page: 1 });
  assert.equal(statusFilterSearch({ status: "SENT", page: 1 }), "?status=SENT");
});
