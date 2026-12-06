import assert from "node:assert/strict";
import { test } from "node:test";
import { assistedAccountOf, listingsApiBase, listingsHref, uploadIntentsApiBase } from "../src/lib/listing-scope.ts";

const ACCOUNT = "0195c0de-0000-7000-8000-00000000d001";

test("the account comes only from an assisted-listings address", () => {
  assert.equal(assistedAccountOf(`/admin/assisted-listings/${ACCOUNT}`), ACCOUNT);
  assert.equal(assistedAccountOf(`/admin/assisted-listings/${ACCOUNT}/new`), ACCOUNT);
  assert.equal(assistedAccountOf(`/admin/assisted-listings/${ACCOUNT}/${ACCOUNT}/availability`), ACCOUNT);
  for (const path of ["/admin/assisted-listings", "/admin/assisted-listings/new", `/agent/listings/${ACCOUNT}`, `/admin/users/${ACCOUNT}`, `/admin/assisted-listings/${ACCOUNT}x`, "", null, undefined]) {
    assert.equal(assistedAccountOf(path), null, String(path));
  }
});

test("without a browser the paths are the caller's own", () => {
  assert.equal(listingsApiBase(), "/v1/me/listings");
  assert.equal(uploadIntentsApiBase(), "/v1/media/upload-intents");
});

test("paths and links follow the account", () => {
  assert.equal(listingsApiBase(ACCOUNT), `/v1/admin/assisted/${ACCOUNT}/listings`);
  assert.equal(uploadIntentsApiBase(ACCOUNT), `/v1/admin/assisted/${ACCOUNT}/upload-intents`);
  assert.equal(listingsHref(null), "/agent/listings");
  assert.equal(listingsHref(null, "/new"), "/agent/listings/new");
  assert.equal(listingsHref(ACCOUNT, "/abc/availability"), `/admin/assisted-listings/${ACCOUNT}/abc/availability`);
});
