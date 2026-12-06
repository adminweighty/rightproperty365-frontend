import assert from "node:assert/strict";
import { test } from "node:test";
import { offerEnded, periodWithLength, priceWords, quantityProblem, totalAmount, unitRange, unitsText } from "../src/lib/subscriptions.ts";

const starter = { unit_label: "property", min_units: 1, max_units: 4 };
const premier = { unit_label: "property", min_units: 60, max_units: null };
const flat = { unit_label: null, min_units: 1, max_units: null };
// Intl puts a no-break space after the currency code.
const words = (...args) => priceWords(...args).replace(/ /g, " ");

test("a price reads with its unit and its period", () => {
  assert.equal(words({ amount: "15.00", currency_code: "USD", period: "MONTHLY" }, starter), "USD 15.00 per property a month");
  assert.equal(words({ amount: "40.50", currency_code: "USD", period: "QUARTERLY" }, starter), "USD 40.50 per property for 3 months");
  assert.equal(words({ amount: "45.00", currency_code: "USD", period: "ONE_OFF" }, { unit_label: "person" }), "USD 45.00 per person");
  assert.equal(words({ amount: "100.00", currency_code: "USD", period: "YEARLY" }, flat), "USD 100.00 a year");
  assert.equal(words({ amount: "14.00", currency_code: "USD", period: "FORTNIGHTLY" }), "USD 14.00 per 2 weeks");
});

test("the quantity a plan takes is said in words", () => {
  assert.equal(unitRange(starter), "1 to 4 properties");
  assert.equal(unitRange(premier), "60 or more properties");
  assert.equal(unitRange({ unit_label: "property", min_units: 1, max_units: 1 }), "1 property");
  assert.equal(unitRange({ unit_label: "post", min_units: 1, max_units: null }), "");
  assert.equal(unitRange(flat), "");
  assert.equal(unitsText("company", 2), "2 companies");
  assert.equal(unitsText("person", 1), "1 person");
});

test("a quantity outside the plan is refused before it is sent", () => {
  assert.equal(quantityProblem(starter, 3), null);
  assert.match(quantityProblem(starter, 5), /4 or fewer/);
  assert.match(quantityProblem(premier, 10), /60 or more/);
  assert.match(quantityProblem(starter, 1.5), /whole number/);
  assert.equal(quantityProblem(flat, 1), null);
  assert.notEqual(quantityProblem(flat, 2), null);
});

test("the invoice total is the price times the quantity, exactly", () => {
  assert.equal(totalAmount("28.50", 3), "85.50");
  assert.equal(totalAmount("0.10", 3), "0.30");
  assert.equal(totalAmount("24.00", 15), "360.00");
  assert.equal(totalAmount("abc", 2), null);
  assert.equal(totalAmount("10.00", 0), null);
});

test("an offer ends after its last day", () => {
  assert.equal(offerEnded({ offer_ends_on: "2026-12-30" }, new Date("2026-12-30T23:00:00Z")), false);
  assert.equal(offerEnded({ offer_ends_on: "2026-12-30" }, new Date("2026-12-31T00:00:01Z")), true);
  assert.equal(offerEnded({ offer_ends_on: null }), false);
  assert.equal(offerEnded({}), false);
});

test("a period is named with its length", () => {
  assert.equal(periodWithLength("QUARTERLY"), "Quarterly (3 months)");
  assert.equal(periodWithLength("ONE_OFF"), "One-off");
  assert.equal(periodWithLength("SOMETHING"), "SOMETHING");
});
