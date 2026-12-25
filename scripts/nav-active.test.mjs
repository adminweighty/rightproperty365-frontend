// Checks which navigation item is marked as the page being shown. Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { activeNavHref } from "../src/lib/nav-active.ts";

// The public navigation's addresses, as in src/components/layout/nav-items.ts.
const navItems = [
  "/listings?deal=sale",
  "/listings?deal=rent",
  "/venues",
  "/tradesmen",
  "/directory/hosts",
  "/directory",
  "/listings?category=commercial",
  "/listings?category=land",
].map((href) => ({ href }));
const professionalsLink = { href: "/#for-professionals" };

const active = (pathname, search = "") => activeNavHref([...navItems, professionalsLink], pathname, search);

test("a search marks the item whose filters it has, whatever else is filtered", () => {
  assert.equal(active("/listings", "deal=sale"), "/listings?deal=sale");
  assert.equal(active("/listings", "deal=sale&city=harare&page=2"), "/listings?deal=sale");
  assert.equal(active("/listings", "deal=rent&rental=short"), "/listings?deal=rent");
  assert.equal(active("/listings", "category=land"), "/listings?category=land");
  assert.equal(active("/listings", "category=commercial&q=office"), "/listings?category=commercial");
});

test("a search with none of the items' filters, and a single listing, mark nothing", () => {
  assert.equal(active("/listings"), null);
  assert.equal(active("/listings", "q=garden"), null);
  assert.equal(active("/listings/three-bedroom-house"), null);
});

test("a page under an item keeps it marked, and the most specific item wins", () => {
  assert.equal(active("/venues"), "/venues");
  assert.equal(active("/tradesmen", "category=plumbing-services"), "/tradesmen");
  assert.equal(active("/directory"), "/directory");
  assert.equal(active("/directory/agencies"), "/directory");
  assert.equal(active("/directory/agencies/sample-realty"), "/directory");
  assert.equal(active("/directory/hosts"), "/directory/hosts");
  assert.equal(active("/directory/hosts/sample-falls-stays"), "/directory/hosts");
});

test("other pages mark nothing, and a link to a place on a page is never current", () => {
  assert.equal(active("/"), null);
  assert.equal(active("/pricing"), null);
  assert.equal(active("/venuesque"), null);
  assert.equal(activeNavHref([professionalsLink], "/"), null);
});

test("a portal's menu marks the page, and a page under it", () => {
  const items = [{ href: "/admin", label: "Dashboard" }, { href: "/admin/users", label: "Users" }];
  assert.equal(activeNavHref(items, "/admin"), "/admin");
  assert.equal(activeNavHref(items, "/admin/users/42"), "/admin/users");
});
