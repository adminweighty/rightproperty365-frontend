// The BRD section 9 figures of the admin report (API 0.82.0). Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { daysText, kpiCsvRows, kpiTiles, rateText } from "../src/lib/report-kpis.ts";

const kpis = {
  listings: { expired: 4, relisted: 1, relist_rate: 0.25, published_now: 12, median_days_published: 12.5 },
  invoices: { issued: 3, paid: 2, overdue: 1 },
};

test("rate and days in words", () => {
  assert.equal(rateText(0.25), "25%");
  assert.equal(rateText(0.3333), "33.3%");
  assert.equal(rateText(null), "No expiries");
  assert.equal(daysText(12.5), "12.5 days");
  assert.equal(daysText(1), "1 day");
  assert.equal(daysText(null), "None published");
});

test("the six tiles", () => {
  const tiles = kpiTiles(kpis);
  assert.deepEqual(tiles.map((t) => t.label), ["Relist rate", "Listings expired", "Median days published", "Invoices issued", "Invoices paid", "Invoices overdue"]);
  assert.equal(tiles[0].value, "25%");
  assert.equal(tiles[0].note, "1 of 4 expired listings were published again.");
  assert.equal(tiles[2].note, "Across the 12 listings on the site now.");
  assert.equal(tiles[5].value, "1");
});

test("nothing expired, and an older API", () => {
  const none = kpiTiles({ ...kpis, listings: { ...kpis.listings, expired: 0, relisted: 0, relist_rate: null } });
  assert.equal(none[0].value, "No expiries");
  assert.equal(none[0].note, "No listing expired in these days.");
  assert.deepEqual(kpiTiles(undefined), []);
  assert.deepEqual(kpiCsvRows(undefined), []);
  assert.equal(kpiCsvRows(kpis).length, 7);
});
