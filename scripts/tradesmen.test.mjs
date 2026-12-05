// Checks the Tradesmen directory's addresses, wording and form checks. Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  RENTAL_TABS,
  businessFieldErrors,
  businessProblems,
  directoryKindPath,
  ineligibleMessage,
  mayListServices,
  readTradesmenFilters,
  rentalKindLabel,
  sentence,
  tradesmenHeading,
  tradesmenPath,
} from "../src/lib/tradesmen.ts";

const categories = [
  { code: "plumbing-services", label: "Plumbing Services", description: "", count: 2, services: [{ code: "plumbing", label: "Plumbing", count: 2 }, { code: "geysers", label: "Geyser installation", count: 0 }] },
  { code: "electrical-services", label: "Electrical Services", description: "", count: 1, services: [{ code: "solar-power", label: "Solar power", count: 1 }] },
];

test("a card names the kind of rental, and a sale has none", () => {
  assert.equal(rentalKindLabel("long"), "Long-term rental");
  assert.equal(rentalKindLabel("short"), "Short-let");
  assert.equal(rentalKindLabel("venue"), "Venue");
  assert.equal(rentalKindLabel(null), null);
  assert.equal(rentalKindLabel(undefined), null);
  assert.equal(rentalKindLabel("let"), null);
});

test("the rentals page has a tab for both kinds and one for each, never one for venues", () => {
  assert.deepEqual(RENTAL_TABS.map((tab) => tab.rental), ["let", "long", "short"]);
});

test("the service providers' list is the Tradesmen page; every other kind keeps its directory", () => {
  assert.equal(directoryKindPath("service-providers"), "/tradesmen");
  assert.equal(directoryKindPath("hosts"), "/directory/hosts");
});

test("the address of a filtered list is always written the same way", () => {
  assert.equal(tradesmenPath(), "/tradesmen");
  assert.equal(tradesmenPath({ q: "roof leak", service: "plumbing", category: "plumbing-services" }), "/tradesmen?category=plumbing-services&service=plumbing&q=roof+leak");
  assert.equal(tradesmenPath({ country: "ZW" }, 3), "/tradesmen?country=ZW&page=3");
  assert.equal(tradesmenPath({ category: "" }, 1), "/tradesmen");
});

test("filters are read against the catalogue", () => {
  // A service names its category, even when the address names another or none.
  assert.deepEqual(readTradesmenFilters({ service: "solar-power", category: "plumbing-services" }, categories), {
    category: "electrical-services", service: "solar-power", q: undefined, country: undefined, region: undefined,
  });
  assert.equal(readTradesmenFilters({ service: "plumbing" }, categories).category, "plumbing-services");
  // What is not offered is dropped, not sent to the API.
  assert.deepEqual(readTradesmenFilters({ service: "thatching", category: "roofing" }, categories), {
    category: undefined, service: undefined, q: undefined, country: undefined, region: undefined,
  });
  const read = readTradesmenFilters({ q: `  ${"x".repeat(150)} `, country: "zw", region: " harare " }, categories);
  assert.equal(read.q.length, 100);
  assert.equal(read.country, "ZW");
  assert.equal(read.region, "harare");
});

test("the heading names the narrowest thing chosen and the place", () => {
  assert.equal(tradesmenHeading({}, categories), "Tradesmen");
  assert.equal(tradesmenHeading({ category: "plumbing-services" }, categories), "Plumbing Services");
  assert.equal(tradesmenHeading({ category: "plumbing-services", service: "plumbing" }, categories, "Harare, Zimbabwe"), "Plumbing in Harare, Zimbabwe");
  assert.equal(tradesmenHeading({}, categories, "Zimbabwe"), "Tradesmen in Zimbabwe");
});

test("every role except the seeker roles may list services", () => {
  assert.equal(mayListServices(["CONSUMER"]), false);
  assert.equal(mayListServices(["TENANT", "CONSUMER"]), false);
  assert.equal(mayListServices([]), false);
  assert.equal(mayListServices(undefined), false);
  for (const role of ["AGENT", "LANDLORD", "PROPERTY_SELLER", "AGENCY_ADMIN", "SOLICITOR", "HOST", "DEVELOPER", "PROPERTY_MANAGER", "SERVICE_PROVIDER"]) {
    assert.equal(mayListServices(["CONSUMER", role]), true, role);
  }
});

test("an account that cannot list services is told why", () => {
  assert.match(ineligibleMessage("SEEKER_ONLY").body, /finding property/);
  assert.match(ineligibleMessage("ROLE_NOT_VERIFIED").title, /being verified/);
  assert.equal(ineligibleMessage(null), null);
  assert.equal(ineligibleMessage("SOMETHING_NEW"), null);
});

test("the business details are checked before they are sent", () => {
  const limits = { name: 120, description: 2000 };
  const good = { name: "Moyo Plumbing", description: "Burst pipes and geysers.", country: "ZW", city: "harare", city_name: "", region_name: "" };
  assert.deepEqual(businessProblems(good, limits, true), {});
  assert.deepEqual(Object.keys(businessProblems({ ...good, name: " ", description: "", country: "" }, limits, true)), ["name", "description", "country"]);
  assert.match(businessProblems({ ...good, name: "x".repeat(121) }, limits, true).name, /at most 120/);
  assert.match(businessProblems({ ...good, description: "x".repeat(2001) }, limits, true).description, /at most 2000/);
  // A country with a list of cities needs one chosen; one without needs the town typed.
  assert.ok(businessProblems({ ...good, city: "" }, limits, true).city);
  assert.ok(businessProblems({ ...good, city: "" }, limits, false).city_name);
  assert.deepEqual(businessProblems({ ...good, city: "", city_name: "Gaborone" }, limits, false), {});
});

test("the API's field messages land on the form's fields as sentences", () => {
  assert.deepEqual(businessFieldErrors({ "business.name": "is required", "business.city": "is not a city of that country; see GET /v1/reference/cities", services: "choose at least one service" }), {
    name: "Is required.",
    city: "Is not a city of that country; see GET /v1/reference/cities.",
  });
  assert.deepEqual(businessFieldErrors(undefined), {});
  assert.equal(sentence("choose at least one service"), "Choose at least one service.");
  assert.equal(sentence("Done."), "Done.");
});
