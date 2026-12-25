import assert from "node:assert/strict";
import { test } from "node:test";
import { startsPageNavigation } from "../src/lib/nav-progress.ts";

const HERE = "https://example.test/listings?deal=sale";
const click = (href, extra = {}) => ({ href, button: 0, modified: false, ...extra });

test("another page of the site starts a navigation", () => {
  assert.equal(startsPageNavigation(click("https://example.test/directory"), HERE), true);
  assert.equal(startsPageNavigation(click("/listings?deal=rent"), HERE), true);
  assert.equal(startsPageNavigation(click("/listings"), HERE), true);
});

test("the same page, another site, a new tab or a download does not", () => {
  assert.equal(startsPageNavigation(click("/listings?deal=sale"), HERE), false);
  assert.equal(startsPageNavigation(click("/listings?deal=sale#results"), HERE), false);
  assert.equal(startsPageNavigation(click("https://other.test/directory"), HERE), false);
  assert.equal(startsPageNavigation(click("mailto:someone@example.test"), HERE), false);
  assert.equal(startsPageNavigation(click("/directory", { target: "_blank" }), HERE), false);
  assert.equal(startsPageNavigation(click("/directory", { download: true }), HERE), false);
  assert.equal(startsPageNavigation(click("/directory", { modified: true }), HERE), false);
  assert.equal(startsPageNavigation(click("/directory", { button: 1 }), HERE), false);
  assert.equal(startsPageNavigation(click("/directory", { target: "_self" }), HERE), true);
});
